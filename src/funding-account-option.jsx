import React from 'react';
import { financialAccountOptionLabel } from './financial-account-labels.js';

export function availableFundingBalance(account) {
  return Number(account.availableBalance ?? account.available_balance ?? account.availableCredit
    ?? account.available_credit ?? account.available_money_balance ?? account.currentBalance
    ?? account.current_balance ?? account.balance ?? 0);
}

export default function FundingAccountOption({
  account, children, disabled = false, outgoing = true, unavailableLabel = 'Unavailable',
}) {
  const balance = availableFundingBalance(account);
  const negative = outgoing && balance < 0;
  const noFunds = outgoing && !(balance > 0);
  const unavailable = disabled || noFunds;
  const state = negative ? 'negative' : unavailable ? 'unavailable' : 'available';
  const reason = negative ? 'Negative balance' : noFunds ? 'No available funds' : unavailableLabel;
  const label = children ?? financialAccountOptionLabel(account, { includeBalance: true });

  return <option value={account.id} disabled={unavailable} className={`funding-account-${state}`}>
    {unavailable ? `${reason} · ${label}` : label}
  </option>;
}
