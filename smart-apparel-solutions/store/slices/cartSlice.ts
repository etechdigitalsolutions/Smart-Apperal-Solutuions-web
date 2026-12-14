
import type { CartItem } from "@/types";

export interface CartState {
  items: CartItem[];
}

export type CartAction =
  | {
      type: "ADD_ITEM";
      payload: CartItem;
    }
  | {
      type: "REMOVE_ITEM";
      payload: {
        productId: string;
        size?: string;
        color?: string;
      };
    }
  | {
      type: "UPDATE_QUANTITY";
      payload: {
        productId: string;
        quantity: number;
        size?: string;
        color?: string;
      };
    }
  | {
      type: "CLEAR_CART";
    };

export const initialCartState: CartState = {
  items: [],
};

function isSameCartItem(
  item: CartItem,
  productId: string,
  size?: string,
  color?: string
) {
  return (
    item.productId === productId &&
    item.size === size &&
    item.color === color
  );
}

function getAvailableStock(item: CartItem) {
  return Math.max(0, Number(item.product.stock) || 0);
}

export function cartReducer(
  state: CartState,
  action: CartAction
): CartState {
  switch (action.type) {
    case "ADD_ITEM": {
      const incomingItem = action.payload;

      if (
        !Number.isInteger(incomingItem.quantity) ||
        incomingItem.quantity < 1
      ) {
        return state;
      }

      const existingItem = state.items.find((item) =>
        isSameCartItem(
          item,
          incomingItem.productId,
          incomingItem.size,
          incomingItem.color
        )
      );

      const maxStock = getAvailableStock(incomingItem);

      if (maxStock < 1) {
        return state;
      }

      if (existingItem) {
        const newQuantity = Math.min(
          existingItem.quantity + incomingItem.quantity,
          maxStock
        );

        if (newQuantity === existingItem.quantity) {
          return state;
        }

        return {
          items: state.items.map((item) =>
            isSameCartItem(
              item,
              incomingItem.productId,
              incomingItem.size,
              incomingItem.color
            )
              ? { ...item, quantity: newQuantity }
              : item
          ),
        };
      }

      return {
        items: [
          ...state.items,
          {
            ...incomingItem,
            quantity: Math.min(incomingItem.quantity, maxStock),
          },
        ],
      };
    }

    case "REMOVE_ITEM":
      return {
        items: state.items.filter(
          (item) =>
            !isSameCartItem(
              item,
              action.payload.productId,
              action.payload.size,
              action.payload.color
            )
        ),
      };

    case "UPDATE_QUANTITY": {
      if (
        !Number.isInteger(action.payload.quantity) ||
        action.payload.quantity < 1
      ) {
        return state;
      }

      const existingItem = state.items.find((item) =>
        isSameCartItem(
          item,
          action.payload.productId,
          action.payload.size,
          action.payload.color
        )
      );

      if (!existingItem) {
        return state;
      }

      const maxStock = getAvailableStock(existingItem);
      const newQuantity = Math.min(
        action.payload.quantity,
        maxStock
      );

      if (newQuantity < 1 || newQuantity === existingItem.quantity) {
        return state;
      }

      return {
        items: state.items.map((item) =>
          isSameCartItem(
            item,
            action.payload.productId,
            action.payload.size,
            action.payload.color
          )
            ? { ...item, quantity: newQuantity }
            : item
        ),
      };
    }

    case "CLEAR_CART":
      return initialCartState;

    default:
      return state;
  }
}
