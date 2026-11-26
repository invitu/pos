# Copyright 2024 Dixmit
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

from odoo import api, models


class PosSession(models.Model):
    _inherit = "pos.session"

    @api.model
    def _load_pos_data_read(self, records, config):
        result = super()._load_pos_data_read(records, config)
        # `_pos_data_process` no longer exists in 20.0. Extra payloads now ride
        # on the loaded record itself, under a key prefixed with an underscore.
        pos_order_copy_fields = [
            field_name
            for field_name, field in self.env["pos.order"]._fields.items()
            if field.copy and field.store and not field.automatic and not field.compute
        ]
        pos_order_line_copy_fields = [
            field_name
            for field_name, field in self.env["pos.order.line"]._fields.items()
            if field.copy and field.store and not field.automatic and not field.compute
        ]
        for record in result:
            record["_pos_order_copy_fields"] = pos_order_copy_fields
            record["_pos_order_line_copy_fields"] = pos_order_line_copy_fields
        return result
