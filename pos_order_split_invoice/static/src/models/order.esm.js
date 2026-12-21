import {PosOrder} from "@point_of_sale/app/models/pos_order";
import {patch} from "@web/core/utils/patch";

patch(PosOrder.prototype, {
    hasSplittedLinesWithoutPartner() {
        return (
            Boolean(!this.partner_id) &&
            this.lines.filter((line) => {
                return line.splitInvoiceAmount(this.pricelist_id, line.getQuantity()) > 0;
            }).length > 0
        );
    },
    canPay() {
        if (this.hasSplittedLinesWithoutPartner()) {
            return false;
        }
        return super.canPay();
    },
    /*
        18.0 removed export_as_JSON(): values computed on the fly are now written
        on the record by setOrderPrices(), called just before the push.
    */
    setOrderPrices() {
        super.setOrderPrices();
        for (const line of this.lines) {
            line.split_invoice_amount = line.splitInvoiceAmount(
                this.pricelist_id,
                line.getQuantity()
            );
        }
    },
});
