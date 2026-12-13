const DEFAULT_COUNTRY_CODE = '91';

export function getWhatsAppNumber(phoneNumber) {
  const rawNumber = String(phoneNumber ?? '').trim();
  let digits = rawNumber.replace(/\D/g, '');
  const hasInternationalPrefix = rawNumber.startsWith('+') || rawNumber.startsWith('00');
  if (rawNumber.startsWith('00')) digits = digits.slice(2);

  if (!hasInternationalPrefix && /^\d{10}$/.test(digits)) {
    return `${DEFAULT_COUNTRY_CODE}${digits}`;
  }
  if (!hasInternationalPrefix && /^0\d{10}$/.test(digits)) {
    return `${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`;
  }

  const hasCountryCode = hasInternationalPrefix || digits.length > 10;
  return hasCountryCode && digits.length >= 8 && digits.length <= 15 ? digits : '';
}

export function createWhatsAppLink(phoneNumber, message) {
  const number = getWhatsAppNumber(phoneNumber);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : '';
}
