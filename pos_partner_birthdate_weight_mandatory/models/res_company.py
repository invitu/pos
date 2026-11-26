from odoo import api, fields, models


class ResCompany(models.Model):
    _inherit = "res.company"

    weight_required = fields.Boolean()

    @api.model
    def _load_pos_data_fields(self, config):
        res = super()._load_pos_data_fields(config)
        res.append("weight_required")
        return res
