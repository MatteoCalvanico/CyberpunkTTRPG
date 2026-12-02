// The workspace explains these native disabled controls on hover, focus and touch.
export function unavailable(reason: string | false | undefined) {
  return { disabled: Boolean(reason), 'data-disabled-reason': reason || undefined };
}
