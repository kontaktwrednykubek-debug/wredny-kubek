"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * E-mail gościa do przypomnienia o porzuconym koszyku — zapamiętywany
 * automatycznie z pola e-mail w formularzu zamówienia. Zalogowany klient
 * nie potrzebuje go (serwer bierze adres z konta).
 */
type ReminderState = {
  email: string;
  setEmail: (email: string) => void;
};

export const useCartReminder = create<ReminderState>()(
  persist(
    (set) => ({
      email: "",
      setEmail: (email) => set({ email }),
    }),
    { name: "wk-cart-reminder" },
  ),
);
