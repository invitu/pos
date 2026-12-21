import {PosOrderline} from "@point_of_sale/app/models/pos_order_line";
import {patch} from "@web/core/utils/patch";

patch(PosOrderline.prototype, {
    /*
        Renamed from split_invoice_amount(): since 18.0 the field of the same
        name is carried by the record itself, a method would be shadowed by it.
    */
    splitInvoiceAmount(pricelist, quantity, price_extra = 0, recurring = false) {
        if (pricelist === undefined) {
            return 0;
        }
        const product = this.product_id;
        const productTmpl = product.product_tmpl_id;
        const rule = productTmpl.getSplitPricelistRule(pricelist, quantity, product);
        if (rule) {
            let price = product.lst_price + (price_extra || 0);
            if (rule.split_base === "pricelist") {
                const base_pricelist = rule.split_base_pricelist_id;
                if (base_pricelist) {
                    price = productTmpl.getPrice(
                        base_pricelist,
                        quantity,
                        price_extra,
                        recurring,
                        product
                    );
                }
            } else if (rule.base === "standard_price") {
                price = this.standard_price;
            }
            return (price * rule.split_percentage) / 100;
        }
        return 0;
    },
});
