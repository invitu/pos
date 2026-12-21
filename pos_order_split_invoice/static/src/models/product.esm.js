import {ProductTemplate} from "@point_of_sale/app/models/product_template";
import {patch} from "@web/core/utils/patch";

patch(ProductTemplate.prototype, {
    /*
        18.0 dropped Product.applicablePricelistItems / isPricelistItemUsable.
        The rule lookup is now the cascade implemented in
        ProductTemplateAccounting.getPrice (variant, template, category, global).
    */
    getSplitPricelistRule(pricelist, quantity, variant = false) {
        if (!pricelist) {
            return null;
        }
        const productTmpl = (variant && variant.product_tmpl_id) || this;
        let rule = null;
        if (variant) {
            rule = pricelist.findBestRule(
                pricelist.getRulesByProductId(variant.id),
                quantity
            );
        }
        if (!rule) {
            rule = pricelist.findBestRule(
                pricelist.getRulesByTmplId(productTmpl.id),
                quantity
            );
        }
        if (!rule) {
            const categoryRulesIds = pricelist.getCategoryRulesIds(
                this.parentCategories
            );
            if (categoryRulesIds.length > 0) {
                rule = pricelist.findBestRule(
                    this.models["product.pricelist.item"].readMany(categoryRulesIds),
                    quantity
                );
            }
        }
        if (!rule) {
            const globalRulesIds = pricelist.getGlobalRulesIds();
            if (globalRulesIds.length > 0) {
                rule = pricelist.findBestRule(
                    this.models["product.pricelist.item"].readMany(globalRulesIds),
                    quantity
                );
            }
        }
        return rule && rule.compute_price === "split" ? rule : null;
    },
    getPrice(
        pricelist,
        quantity,
        price_extra = 0,
        recurring = false,
        variant = false,
        original_line = false,
        related_lines = []
    ) {
        let price = super.getPrice(...arguments);
        const rule = this.getSplitPricelistRule(pricelist, quantity, variant);
        if (rule) {
            price -=
                (this.getPrice(
                    rule.split_base_pricelist_id,
                    quantity,
                    price_extra,
                    recurring,
                    variant,
                    original_line,
                    related_lines
                ) *
                    rule.split_percentage) /
                100;
        }
        return price;
    },
});
