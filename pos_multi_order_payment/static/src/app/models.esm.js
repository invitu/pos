/*
    Copyright 2023 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/

import {PosOrder} from "@point_of_sale/app/models/pos_order";
import {patch} from "@web/core/utils/patch";

// `setup` / `init_from_JSON` / `export_as_JSON` are gone in 20.0: `payment_order_id`
// is a plain `pos.order` field, loaded and written back by the data layer.
patch(PosOrder.prototype, {
    add_paymentline_amount(payment_method, due) {
        const result = this.addPaymentline(payment_method);
        if (result.status) {
            result.data.setAmount(due);
        }
        return result;
    },
});
