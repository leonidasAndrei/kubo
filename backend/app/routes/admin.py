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

@admin_bp.route("/<int:apartment_id>/rules", methods=["PATCH"]) #UPDATE RULES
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

@admin_bp.route("/<int:apartment_id>/transfer", methods=["POST"]) #TRANSFER ADMIN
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

@admin_bp.route("/<int:apartment_id>/status", methods=["PATCH"]) #CHANGE APARTMENT STATUS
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

@admin_bp.route("/<int:apartment_id>/capacity", methods=["PATCH"]) #CHANGE CAPACITY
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

@admin_bp.route("/<int:apartment_id>/members/<int:member_id>", methods=["DELETE"]) #REMOVE MEMBER
def remove_member(apartment_id, member_id):
    admin_id = request.args.get("admin_id", type=int)
    admin, apt = verify_admin(admin_id, apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    target = db.session.get(User, member_id)
    if not target or target.apartment_id != apt.id:
        return jsonify({"error": "Member not found in this apartment."}), 404
    if target.id == admin.id:
        return jsonify({"error": "You cannot remove yourself. Transfer admin rights first."}), 400

    # If the removed roommate was the designated rent collector, clear that reference
    if apt.rent_collector_id == target.id:
        apt.rent_collector_id = None

    target.apartment_id = None
    target.rules_accepted = False
    target.is_out_of_town = False
    target.is_admin = False

    db.session.commit()
    return jsonify({
        "message": f"{target.name} removed from apartment.",
        "apartment": serialize_apartment(apt),
    }), 200

@admin_bp.route("/<int:apartment_id>/details", methods=["PATCH"]) #EDIT APARTMENT DETAILS
def update_apartment_details(apartment_id):
    data = request.get_json() or {}
    admin, apt = verify_admin(data.get("admin_id"), apartment_id)
    if not apt:
        return jsonify({"error": "Admin privileges required."}), 403

    if "name" in data:
        new_name = (data.get("name") or "").strip()
        if not new_name:
            return jsonify({"error": "Apartment name cannot be empty."}), 400
        apt.name = new_name

    if "max_members" in data:
        try:
            new_max = int(data.get("max_members"))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid member limit."}), 400
        if new_max < 1:
            return jsonify({"error": "Apartment must allow at least 1 member."}), 400
        if new_max < len(apt.members):
            return jsonify({
                "error": f"Cannot set limit to {new_max}; apartment already has {len(apt.members)} members."
            }), 400
        apt.max_members = new_max

    if "rules_text" in data:
        new_rules = (data.get("rules_text") or "").strip()
        if not new_rules:
            return jsonify({"error": "House charter rules cannot be empty."}), 400
        apt.rules_text = new_rules
        if data.get("require_reaccept", False):
            for member in apt.members:
                if member.id != admin.id:
                    member.rules_accepted = False

    if "is_closed" in data:
        is_closed = bool(data.get("is_closed"))
        reason = (data.get("close_reason") or data.get("reason") or "").strip()
        if is_closed and not reason:
            return jsonify({"error": "Please provide a reason for closing the apartment."}), 400
        apt.is_closed = is_closed
        apt.close_reason = reason if is_closed else None

    db.session.commit()
    return jsonify({"apartment": serialize_apartment(apt)}), 200