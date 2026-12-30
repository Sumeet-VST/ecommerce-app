export default function cleanField(name, value) {
  if (name === 'phone') return value.replace(/\D/g, '').slice(0, 10);
  if (name === 'postal_code') return value.replace(/\D/g, '').slice(0, 6);
  if (name === 'city' || name === 'state') return value.replace(/\p{Nd}/gu, '');
  return value;
}