from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from ..models import db, Apartment, User, RentPayment

rent_bp = Blueprint("rent", __name__, url_prefix="/rent")


@rent_bp.route("/<int:apartment_id>", methods=["GET"])
def get_monthly_rent(apartment_id):
    apt = db.session.get(Apartment, apartment_id)
    if not apt:
        return jsonify({"error": "Apartment not found."}), 404

    # Default to current YYYY-MM if not passed
    month = request.args.get("month") or datetime.now(timezone.utc).strftime("%Y-%m")

    # Ensure every current member has a RentPayment record for this month
    existing = {
        rp.user_id: rp
        for rp in RentPayment.query.filter_by(apartment_id=apartment_id, month=month).all()
    }

    created_any = False
    for member in apt.members:
        if member.id not in existing:
            rp = RentPayment(
                apartment_id=apartment_id,
                user_id=member.id,
                month=month,
                amount_due=member.room_rent_share,
                is_paid=False,
            )
            db.session.add(rp)
            created_any = True

    if created_any:
        db.session.commit()

    payments = RentPayment.query.filter_by(apartment_id=apartment_id, month=month).all()
    total_rent = sum(p.amount_due for p in payments)
    total_paid = sum(p.amount_due for p in payments if p.is_paid)

    collector = (
        db.session.get(User, apt.rent_collector_id)
        if apt.rent_collector_id
        else None
    )

    return jsonify({
        "month": month,
        "rent_payment_mode": apt.rent_payment_mode,
        "rent_collector_id": apt.rent_collector_id,
        "rent_collector_name": collector.name if collector else None,
        "rent_due_day": apt.rent_due_day,
        "total_rent": total_rent,
        "total_paid": total_paid,
        "payments": [p.to_dict() for p in payments],
    }), 200


@rent_bp.route("/<int:apartment_id>/config", methods=["PATCH"])
def update_rent_config(apartment_id):
    data = request.get_json() or {}
    admin = db.session.get(User, data.get("admin_id"))
    apt = db.session.get(Apartment, apartment_id)

    if not admin or not apt or admin.apartment_id != apt.id or not admin.is_admin:
        return jsonify({"error": "Admin privileges required."}), 403

    mode = data.get("rent_payment_mode")
    if mode in {"single_collector", "direct_payment"}:
        apt.rent_payment_mode = mode

    if "rent_collector_id" in data:
        apt.rent_collector_id = data["rent_collector_id"] or None

    if "rent_due_day" in data:
        due_day = int(data["rent_due_day"])
        if 1 <= due_day <= 31:
            apt.rent_due_day = due_day

    # Update unequal room shares: shares = [{ "user_id": 1, "amount": 450 }, ...]
    month = data.get("month") or datetime.now(timezone.utc).strftime("%Y-%m")
    for share in data.get("shares", []):
        uid = share.get("user_id")
        amount = float(share.get("room_rent_share", share.get("amount", 0)))

        member = db.session.get(User, uid)
        if member and member.apartment_id == apt.id:
            member.room_rent_share = amount

            if month:
                payment = RentPayment.query.filter_by(
                    apartment_id=apt.id, user_id=uid, month=month
                ).first()
                if payment:
                    payment.amount_due = amount

    db.session.commit()

    

    db.session.commit()
    return jsonify({"message": "Rent settings updated.", "apartment": apt.to_dict()}), 200


@rent_bp.route("/payment/<int:payment_id>/toggle", methods=["PATCH"])
def toggle_rent_payment(payment_id):
    rp = db.session.get(RentPayment, payment_id)
    if not rp:
        return jsonify({"error": "Rent payment record not found."}), 404

    rp.is_paid = not rp.is_paid
    rp.paid_at = datetime.now(timezone.utc) if rp.is_paid else None
    db.session.commit()

    return jsonify(rp.to_dict()), 200