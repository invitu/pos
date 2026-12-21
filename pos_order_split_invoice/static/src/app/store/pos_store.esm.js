/*
    Copyright 2024 Dixmit
    License OPL-1.0 or later (https://www.odoo.com/documentation/15.0/es/legal/licenses.html#odoo-apps).
*/

import {ConfirmationDialog} from "@web/core/confirmation_dialog/confirmation_dialog";
import {PosStore} from "@point_of_sale/app/services/pos_store";
import {_t} from "@web/core/l10n/translation";
import {patch} from "@web/core/utils/patch";

patch(PosStore.prototype, {
    async getProductInfo(
        productTemplate,
        quantity,
        priceExtra = 0,
        productProduct = false
    ) {
        const result = await super.getProductInfo(...arguments);
        const order = this.getOrder();
        const rule = productTemplate.getSplitPricelistRule(
            order && order.pricelist_id,
            quantity,
            productProduct
        );
        if (rule) {
            // Show the undiscounted price, the one the splitting partner pays.
            const overridedValues = {
                pricelist: rule.base_pricelist_id,
                fiscalPosition: (order && order.fiscal_position_id) || false,
            };
            // The popup reads its header and its "Financials" block from
            // `productTaxDetails`, which `super` built on the order pricelist:
            // it has to be rebuilt on the base pricelist too, otherwise only the
            // `productInfo` block below would drop the split discount.
            result.productTaxDetails =
                productTemplate.type === "combo"
                    ? productTemplate.getComboTaxDetails({overridedValues})
                    : productTemplate.getTaxDetails({overridedValues});
            const priceWithoutTax = result.productTaxDetails.total_excluded;
            const margin = priceWithoutTax - productTemplate.standard_price;
            result.marginCurrency = this.formatCurrency(margin);
            result.marginPercent = priceWithoutTax
                ? Math.round((margin / priceWithoutTax) * 10000) / 100
                : 0;
            result.productInfo = await this.data.call(
                "product.template",
                "get_product_info_pos",
                [
                    [productTemplate && productTemplate.id],
                    productTemplate.getPrice(
                        rule.base_pricelist_id,
                        quantity,
                        priceExtra,
                        false,
                        productProduct
                    ),
                    quantity,
                    this.config.id,
                    productProduct && productProduct.id,
                ],
                {
                    context: {
                        fiscal_position_id:
                            (order &&
                                order.fiscal_position_id &&
                                order.fiscal_position_id.id) ??
                            false,
                    },
                }
            );
        }
        return result;
    },
    /*
        17.0 raised this popup from Order.canPay(). Since 18.0 the models have no
        access to the services, so it is raised where pay() lives: the store.
    */
    async pay() {
        const order = this.getOrder();
        if (
            order &&
            order.hasSplittedLinesWithoutPartner() &&
            this.router.currentScreen() === "ProductScreen"
        ) {
            // Warning should only be raised on Product Screen.
            this.dialog.add(ConfirmationDialog, {
                title: _t("Partner is not defined"),
                body: _t("You need to define a partner because some lines will be splitted"),
            });
        }
        return await super.pay();
    },
});
