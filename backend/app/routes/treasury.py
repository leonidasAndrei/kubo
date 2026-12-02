from flask import Blueprint, request, jsonify
from ..models import db, Apartment, User, Expense, ExpenseShare, Settlement
from .chores import compute_leaderboard

treasury_bp = Blueprint("treasury", __name__, url_prefix="/treasury")


def calculate_balances_and_debts(apt):
    """Computes net balances (expenses + settlements + optional slacker tax) and simplified transfers."""
    members = apt.members
    net = {m.id: 0.0 for m in members}
    names = {m.id: m.name for m in members}

    # 1. Process all shared expenses
    expenses = Expense.query.filter_by(apartment_id=apt.id).all()
    for exp in expenses:
        if exp.paid_by_id in net:
            net[exp.paid_by_id] += exp.total_amount
        for share in exp.shares:
            if share.user_id in net:
                net[share.user_id] -= share.amount_owed

    # 2. Process all recorded settlements
    settlements = Settlement.query.filter_by(apartment_id=apt.id).all()
    for s in settlements:
        if s.from_user_id in net:
            net[s.from_user_id] += s.amount
        if s.to_user_id in net:
            net[s.to_user_id] -= s.amount

    # 3. Factor in Slacker Tax if enabled by Admin
    slacker_adjustments = {m.id: 0.0 for m in members}
    if apt.slacker_tax_enabled:
        avg_pts, leaderboard = compute_leaderboard(apt)
        total_tax_pool = sum(row["slacker_tax"] for row in leaderboard)

        if total_tax_pool > 0:
            # Slackers owe their penalty; active members above average split the credit
            above_avg = [
                m for m in members
                if not m.is_out_of_town and m.chore_points > avg_pts
            ]
            total_surplus = sum(m.chore_points - avg_pts for m in above_avg)

            for row in leaderboard:
                if row["slacker_tax"] > 0:
                    slacker_adjustments[row["user_id"]] -= row["slacker_tax"]
                    net[row["user_id"]] -= row["slacker_tax"]

            if total_surplus > 0:
                for m in above_avg:
                    credit = round(total_tax_pool * ((m.chore_points - avg_pts) / total_surplus), 2)
                    slacker_adjustments[m.id] += credit
                    net[m.id] += credit

    # Build member summary list
    balances = [
        {
            "user_id": m.id,
            "name": m.name,
            "is_out_of_town": m.is_out_of_town,
            "slacker_adjustment": round(slacker_adjustments[m.id], 2),
            "net_balance": round(net[m.id], 2),
        }
        for m in members
    ]

    # 4. Greedy Debt Simplification (minimum transactions)
    debtors = [[uid, round(-bal, 2)] for uid, bal in net.items() if round(bal, 2) < -0.01]
    creditors = [[uid, round(bal, 2)] for uid, bal in net.items() if round(bal, 2) > 0.01]

    debtors.sort(key=lambda x: x[1], reverse=True)
    creditors.sort(key=lambda x: x[1], reverse=True)

    simplified_debts = []
    i, j = 0, 0
    while i < len(debtors) and j < len(creditors):
        debtor_id, debt_amt = debtors[i]
        creditor_id, cred_amt = creditors[j]
        transfer = round(min(debt_amt, cred_amt), 2)

        if transfer > 0:
            simplified_debts.append({
                "from_user_id": debtor_id,
                "from_user_name": names.get(debtor_id, "Unknown"),
                "to_user_id": creditor_id,
                "to_user_name": names.get(creditor_id, "Unknown"),
                "amount": transfer,
            })

        debtors[i][1] = round(debt_amt - transfer, 2)
        creditors[j][1] = round(cred_amt - transfer, 2)

        if debtors[i][1] <= 0.01:
            i += 1
        if creditors[j][1] <= 0.01:
            j += 1

    return balances, simplified_debts


@treasury_bp.route("/<int:apartment_id>", methods=["GET"])
def get_treasury(apartment_id):
    apt = db.session.get(Apartment, apartment_id)
    if not apt:
        return jsonify({"error": "Apartment not found."}), 404

    expenses = (
        Expense.query.filter_by(apartment_id=apartment_id)
        .order_by(Expense.created_at.desc())
        .all()
    )
    settlements = (
        Settlement.query.filter_by(apartment_id=apartment_id)
        .order_by(Settlement.created_at.desc())
        .limit(20)
        .all()
    )
    balances, simplified_debts = calculate_balances_and_debts(apt)

    return jsonify({
        "slacker_tax_enabled": apt.slacker_tax_enabled,
        "balances": balances,
        "simplified_debts": simplified_debts,
        "expenses": [e.to_dict() for e in expenses],
        "settlements": [s.to_dict() for s in settlements],
    }), 200


@treasury_bp.route("/expense", methods=["POST"])
def create_expense():
    data = request.get_json() or {}
    apt = db.session.get(Apartment, data.get("apartment_id"))
    payer = db.session.get(User, data.get("paid_by_id"))
    title = (data.get("title") or "").strip()
    category = (data.get("category") or "General").strip()
    split_type = data.get("split_type", "equal")

    try:
        total_amount = round(float(data.get("total_amount", 0)), 2)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid total amount."}), 400

    if not apt or not payer or payer.apartment_id != apt.id:
        return jsonify({"error": "Invalid apartment or payer."}), 400
    if not title or total_amount <= 0:
        return jsonify({"error": "Title and positive amount are required."}), 400

    # Determine shares based on split_type
    share_rows = []
    if split_type == "custom":
        # Expects custom_shares: [{ "user_id": 1, "amount": 15.0 }, ...]
        custom_shares = data.get("custom_shares", [])
        valid_shares = [
            (int(s["user_id"]), round(float(s["amount"]), 2))
            for s in custom_shares
            if float(s.get("amount", 0)) > 0
        ]
        if not valid_shares:
            return jsonify({"error": "Provide at least one positive custom share."}), 400
        if abs(sum(amt for _, amt in valid_shares) - total_amount) > 0.02:
            return jsonify({"error": "Custom shares must add up to the total amount."}), 400
        share_rows = valid_shares
    else:
        # 'equal' -> all members; 'present_only' -> exclude out-of-town members
        participants = (
            [m for m in apt.members if not m.is_out_of_town]
            if split_type == "present_only"
            else list(apt.members)
        )
        if not participants:
            return jsonify({"error": "No eligible roommates to split this expense."}), 400

        base_share = round(total_amount / len(participants), 2)
        remainder = round(total_amount - (base_share * len(participants)), 2)
        for idx, member in enumerate(participants):
            amt = round(base_share + (remainder if idx == 0 else 0.0), 2)
            share_rows.append((member.id, amt))

    expense = Expense(
        apartment_id=apt.id,
        paid_by_id=payer.id,
        title=title,
        category=category,
        total_amount=total_amount,
        split_type=split_type,
    )
    db.session.add(expense)
    db.session.flush()

    for uid, amt in share_rows:
        db.session.add(ExpenseShare(expense_id=expense.id, user_id=uid, amount_owed=amt))

    db.session.commit()
    return jsonify(expense.to_dict()), 201


@treasury_bp.route("/expense/<int:expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    exp = db.session.get(Expense, expense_id)
    if not exp:
        return jsonify({"error": "Expense not found."}), 404

    db.session.delete(exp)
    db.session.commit()
    return jsonify({"message": "Expense deleted."}), 200


@treasury_bp.route("/settle", methods=["POST"])
def record_settlement():
    data = request.get_json() or {}
    apt = db.session.get(Apartment, data.get("apartment_id"))
    from_user = db.session.get(User, data.get("from_user_id"))
    to_user = db.session.get(User, data.get("to_user_id"))
    note = (data.get("note") or "Settled up").strip()

    try:
        amount = round(float(data.get("amount", 0)), 2)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid settlement amount."}), 400

    if not apt or not from_user or not to_user or from_user.id == to_user.id or amount <= 0:
        return jsonify({"error": "Invalid settlement details."}), 400

    settlement = Settlement(
        apartment_id=apt.id,
        from_user_id=from_user.id,
        to_user_id=to_user.id,
        amount=amount,
        note=note,
    )
    db.session.add(settlement)
    db.session.commit()
    return jsonify(settlement.to_dict()), 201