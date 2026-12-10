export function isInvalidEgyptianPhoneError(error) {
  return error?.status === 400 &&
    typeof error.message === 'string' &&
    error.message.toLowerCase().includes('valid egyptian mobile');
}
