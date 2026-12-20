const fetchOriginal = globalThis.fetch;
const route = "https://console.melipayamak.com/api/send/shared/integration-test-token";

globalThis.fetch = function fetchWithTestSms(input, options) {
  const url = input instanceof Request ? input.url : String(input);
  if (url !== route) return fetchOriginal(input, options);
  return fetchOriginal(process.env.MOCK_SMS_URL, options);
};
