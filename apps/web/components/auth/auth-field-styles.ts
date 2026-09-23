/** Shared auth form tokens — match homeCard / checkout surfaces. */
export const authInputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";

export const authLabelCls = "mb-1.5 block text-xs font-bold text-ajeeb-text";

export const authFineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep";

export const authPrimaryBtnCls = `touch-manipulation inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-ajeeb py-3.5 text-sm font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${authFineHover}`;

export const authLinkCls =
  "font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-deep [@media(hover:hover)_and_(pointer:fine)]:hover:underline";

export const authAlertErrorCls =
  "rounded-xl bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700";

export const authAlertSuccessCls =
  "rounded-xl bg-green-50 px-3 py-2.5 text-xs font-semibold text-green-800";
