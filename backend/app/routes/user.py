from flask import Blueprint, request, jsonify
from ..models import db, User

user_bp = Blueprint("user", __name__, url_prefix="/user")


@user_bp.route("/<int:user_id>/out-of-town", methods=["PATCH"])
def toggle_out_of_town(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    user.is_out_of_town = not user.is_out_of_town
    db.session.commit()

    return jsonify({
        "message": "Out-of-town status updated.",
        "user": user.to_dict(),
    }), 200


@user_bp.route("/<int:user_id>/leave", methods=["POST"])
def leave_apartment(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if user.is_admin:
        return jsonify({"error": "Transfer admin role before leaving the apartment."}), 400

    user.apartment_id = None
    user.rules_accepted = False
    user.is_out_of_town = False
    db.session.commit()

    return jsonify({"message": "Left apartment.", "user": user.to_dict()}), 200