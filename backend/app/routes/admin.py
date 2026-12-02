from flask import Blueprint, request, jsonify
from ..models import db, User, Apartment, generate_invite_code

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


def verify_admin(admin_id, apartment_id):
    admin = db.session.get(User, admin_id)
    apt = db.session.get(Apartment, apartment_id)
    if not admin or not apt or admin.apartment_id != apt.id or not admin.is_admin:
        return None, None
    return admin, apt


def serialize_apartment(apt):
    data = apt.to_dict()
    data["members"] = [m.to_dict() for m in apt.members]
    return data


@admin_bp.route("/<int:apartment_id>/regenerate-code", methods=["POST"])
def regenerate_invite_code(apartment_id):
    data = request.get_json() or {}
    _, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403
    if len(apt.members) >= apt.max_members:
        return jsonify({"error": "Apartment is at maximum capacity."}), 400

    while True:
        new_code = generate_invite_code()
        if not Apartment.query.filter_by(invite_code=new_code).first():
            break

    apt.invite_code = new_code
    db.session.commit()
    return jsonify({"apartment": serialize_apartment(apt)}), 200


@admin_bp.route("/<int:apartment_id>/rules", methods=["PATCH"])
def update_rules(apartment_id):
    data = request.get_json() or {}
    admin, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    rules_text = data.get("rules_text", "").strip()
    require_reaccept = data.get("require_reaccept", False)

    if not rules_text:
        return jsonify({"error": "Rules text cannot be empty."}), 400

    apt.rules_text = rules_text
    if require_reaccept:
        for member in apt.members:
            if member.id != admin.id:
                member.rules_accepted = False

    db.session.commit()
    return jsonify({"apartment": serialize_apartment(apt)}), 200


@admin_bp.route("/<int:apartment_id>/transfer", methods=["POST"])
def transfer_admin(apartment_id):
    data = request.get_json() or {}
    admin, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    new_admin = db.session.get(User, data.get("target_user_id"))
    if not new_admin or new_admin.apartment_id != apt.id:
        return jsonify({"error": "Target member not found in this apartment."}), 404
    if new_admin.id == admin.id:
        return jsonify({"error": "You are already the admin."}), 400

    admin.is_admin = False
    new_admin.is_admin = True
    db.session.commit()

    return jsonify({
        "user": admin.to_dict(),
        "apartment": serialize_apartment(apt),
    }), 200

@admin_bp.route("/<int:apartment_id>/status", methods=["PATCH"])
def update_apartment_status(apartment_id):
    data = request.get_json() or {}
    _, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    is_closed = bool(data.get("is_closed", False))
    reason = (data.get("reason") or "").strip()

    if is_closed and not reason:
        return jsonify({"error": "Please provide a reason for closing the apartment."}), 400

    apt.is_closed = is_closed
    apt.close_reason = reason if is_closed else None
    db.session.commit()

    return jsonify({"apartment": serialize_apartment(apt)}), 200

@admin_bp.route("/<int:apartment_id>/capacity", methods=["PATCH"])
def update_capacity(apartment_id):
    data = request.get_json() or {}
    _, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    try:
        new_max = int(data.get("max_members", 4))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid member limit."}), 400

    if new_max < 1:
        return jsonify({"error": "Apartment must allow at least 1 member."}), 400
    if new_max < len(apt.members):
        return jsonify({
            "error": f"Cannot set limit to {new_max}; apartment already has {len(apt.members)} members."
        }), 400

    apt.max_members = new_max
    db.session.commit()
    return jsonify({"apartment": serialize_apartment(apt)}), 200