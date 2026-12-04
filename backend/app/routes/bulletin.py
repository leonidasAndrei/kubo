from flask import Blueprint, request, jsonify
from ..models import db, Memo, User, Apartment

bulletin_bp = Blueprint("bulletin", __name__, url_prefix="/bulletin")

VALID_TYPES = {"info", "shopping", "guest_alert", "event"}


@bulletin_bp.route("/<int:apartment_id>", methods=["GET"])
def get_memos(apartment_id):
    apt = db.session.get(Apartment, apartment_id)
    if not apt:
        return jsonify({"error": "Apartment not found."}), 404

    # Optional query filter: /bulletin/1?type=shopping
    memo_type = request.args.get("type")
    query = Memo.query.filter_by(apartment_id=apartment_id)

    if memo_type:
        query = query.filter_by(memo_type=memo_type)

    memos = query.order_by(Memo.created_at.desc()).all()
    return jsonify([m.to_dict() for m in memos]), 200


@bulletin_bp.route("", methods=["POST"])
def create_memo():
    data = request.get_json() or {}
    apartment_id = data.get("apartment_id")
    author_id = data.get("author_id")
    memo_type = (data.get("memo_type") or "").strip()
    title = (data.get("title") or "").strip() or None
    details = (data.get("details") or "").strip() or None
    event_date = (data.get("event_date") or "").strip() or None

    if memo_type not in VALID_TYPES:
        return jsonify({"error": f"Invalid memo_type. Must be one of {list(VALID_TYPES)}"}), 400
    if not title:
        return jsonify({"error": "Title is required."}), 400

    user = db.session.get(User, author_id)
    if not user or user.apartment_id != apartment_id:
        return jsonify({"error": "User does not belong to this apartment."}), 403

    memo = Memo(
        apartment_id=apartment_id,
        author_id=author_id,
        memo_type=memo_type,
        title=title,
        details=details,
        event_date=event_date,
    )
    db.session.add(memo)
    db.session.commit()

    return jsonify(memo.to_dict()), 201


@bulletin_bp.route("/<int:memo_id>/toggle", methods=["PATCH"])
def toggle_memo(memo_id):
    memo = db.session.get(Memo, memo_id)
    if not memo:
        return jsonify({"error": "Memo not found."}), 404

    memo.is_resolved = not memo.is_resolved
    db.session.commit()

    return jsonify(memo.to_dict()), 200


@bulletin_bp.route("/<int:memo_id>", methods=["DELETE"])
def delete_memo(memo_id):
    memo = db.session.get(Memo, memo_id)
    if not memo:
        return jsonify({"error": "Memo not found."}), 404

    db.session.delete(memo)
    db.session.commit()

    return jsonify({"message": "Memo deleted."}), 200