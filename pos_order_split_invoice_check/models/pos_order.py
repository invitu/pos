from odoo import models


class PosOrder(models.Model):
    _inherit = "pos.order"

    def _create_splitting_invoice(self, move_vals):
        new_move = super()._create_splitting_invoice(move_vals)
        if self.env.company.splitting_invoices_review:
            # account.move.to_check disappeared in 20.0: the flag became the
            # 'todo' value of the new review_state selection (see
            # account.move.set_moves_checked and account_journal_dashboard).
            new_move.review_state = "todo"
        return new_move
