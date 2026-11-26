/*
    Copyright 2024 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {Component} from "@odoo/owl";
import {ControlButtons} from "@point_of_sale/app/screens/product_screen/control_buttons/control_buttons";
import {patch} from "@web/core/utils/patch";
import {usePos} from "@point_of_sale/app/hooks/pos_hook";

export class CopyOrderButton extends Component {
    static template = "pos_order_copy.CopyOrderButton";
    setup() {
        this.pos = usePos();
    }

    async onClick() {
        var order = this.pos.getOrder();
        const newOrder = await this.pos.copy_on_new_order(order);
        this.pos.navigate("ProductScreen", {orderUuid: newOrder.uuid});
    }
}

// `ProductScreen.addControlButton` disappeared in 18.0: control buttons are now
// declared by extending the `point_of_sale.ControlButtons` template.
patch(ControlButtons, {
    components: {
        ...ControlButtons.components,
        CopyOrderButton,
    },
});
