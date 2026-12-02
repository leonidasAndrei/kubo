from flask import Blueprint, request, jsonify
from ..models import db, Apartment, User, Chore, ChoreLog

chores_bp = Blueprint("chores", __name__, url_prefix="/chores")


def compute_leaderboard(apt):
    active_members = [m for m in apt.members if not m.is_out_of_town]
    avg_points = (
        sum(m.chore_points for m in active_members) / len(active_members)
        if active_members
        else 0.0
    )

    leaderboard = []
    for m in sorted(apt.members, key=lambda u: u.chore_points, reverse=True):
        if m.is_out_of_town or not apt.slacker_tax_enabled:
            deficit = 0.0
            slacker_tax = 0.0
        else:
            deficit = max(0.0, avg_points - m.chore_points)
            slacker_tax = round(deficit * apt.slacker_point_value, 2)

        leaderboard.append({
            "user_id": m.id,
            "name": m.name,
            "chore_points": m.chore_points,
            "is_out_of_town": m.is_out_of_town,
            "points_deficit": round(deficit, 1),
            "slacker_tax": slacker_tax,
        })

    return round(avg_points, 1), leaderboard


@chores_bp.route("/<int:apartment_id>", methods=["GET"])
def get_chores_dashboard(apartment_id):
    apt = db.session.get(Apartment, apartment_id)
    if not apt:
        return jsonify({"error": "Apartment not found."}), 404

    chores = Chore.query.filter_by(apartment_id=apartment_id).all()
    logs = (
        ChoreLog.query.filter_by(apartment_id=apartment_id)
        .order_by(ChoreLog.completed_at.desc())
        .limit(20)
        .all()
    )
    avg_points, leaderboard = compute_leaderboard(apt)

    return jsonify({
        "slacker_tax_enabled": apt.slacker_tax_enabled,
        "slacker_point_value": apt.slacker_point_value,
        "average_points": avg_points,
        "leaderboard": leaderboard,
        "chores": [c.to_dict() for c in chores],
        "recent_logs": [l.to_dict() for l in logs],
    }), 200


@chores_bp.route("", methods=["POST"])
def create_chore():
    data = request.get_json() or {}
    apartment_id = data.get("apartment_id")
    title = (data.get("title") or "").strip()
    frequency = (data.get("frequency") or "As needed").strip()

    try:
        points = int(data.get("points", 5))
    except (TypeError, ValueError):
        return jsonify({"error": "Points must be a whole number."}), 400

    if not title or points < 1:
        return jsonify({"error": "Title and positive points are required."}), 400

    chore = Chore(
        apartment_id=apartment_id,
        title=title,
        points=points,
        frequency=frequency,
    )
    db.session.add(chore)
    db.session.commit()

    return jsonify(chore.to_dict()), 201


@chores_bp.route("/<int:chore_id>", methods=["DELETE"])
def delete_chore(chore_id):
    chore = db.session.get(Chore, chore_id)
    if not chore:
        return jsonify({"error": "Chore not found."}), 404

    db.session.delete(chore)
    db.session.commit()
    return jsonify({"message": "Chore deleted."}), 200


@chores_bp.route("/<int:chore_id>/complete", methods=["POST"])
def complete_chore(chore_id):
    data = request.get_json() or {}
    user = db.session.get(User, data.get("user_id"))
    chore = db.session.get(Chore, chore_id)

    if not user or not chore or user.apartment_id != chore.apartment_id:
        return jsonify({"error": "Invalid user or chore."}), 400

    user.chore_points += chore.points
    log = ChoreLog(
        apartment_id=chore.apartment_id,
        chore_id=chore.id,
        user_id=user.id,
        chore_title=chore.title,
        points_earned=chore.points,
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({
        "message": f"+{chore.points} pts awarded to {user.name}!",
        "user": user.to_dict(),
        "log": log.to_dict(),
    }), 201


@chores_bp.route("/<int:apartment_id>/slacker-settings", methods=["PATCH"])
def update_slacker_settings(apartment_id):
    data = request.get_json() or {}
    admin = db.session.get(User, data.get("admin_id"))
    apt = db.session.get(Apartment, apartment_id)

    if not admin or not apt or admin.apartment_id != apt.id or not admin.is_admin:
        return jsonify({"error": "Admin privileges required."}), 403

    if "slacker_tax_enabled" in data:
        apt.slacker_tax_enabled = bool(data["slacker_tax_enabled"])

    if "slacker_point_value" in data:
        try:
            rate = float(data["slacker_point_value"])
            if rate < 0:
                raise ValueError()
            apt.slacker_point_value = rate
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid Slacker Tax rate."}), 400

    db.session.commit()
    return jsonify({
        "slacker_tax_enabled": apt.slacker_tax_enabled,
        "slacker_point_value": apt.slacker_point_value,
    }), 200


@chores_bp.route("/<int:apartment_id>/reset", methods=["POST"])
def reset_chore_cycle(apartment_id):
    data = request.get_json() or {}
    admin = db.session.get(User, data.get("admin_id"))
    apt = db.session.get(Apartment, apartment_id)

    if not admin or not apt or admin.apartment_id != apt.id or not admin.is_admin:
        return jsonify({"error": "Admin privileges required."}), 403

    for member in apt.members:
        member.chore_points = 0

    ChoreLog.query.filter_by(apartment_id=apartment_id).delete()
    db.session.commit()
    return jsonify({"message": "Chore cycle reset to 0 points."}), 200