export function getSmtpConfig(env = process.env) {
  const host = String(env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(env.SMTP_PORT || 465);
  const user = String(env.SMTP_USER || '').trim();
  const pass = env.SMTP_PASS || '';
  const from = String(env.SMTP_FROM || user).trim();
  const secureSetting = String(env.SMTP_SECURE || '').trim().toLowerCase();

  if (
    !host
    || !Number.isInteger(port)
    || port < 1
    || port > 65535
    || !user
    || !pass
    || !from
    || (secureSetting && !['true', 'false'].includes(secureSetting))
  ) {
    return null;
  }

  return {
    host,
    port,
    secure: secureSetting ? secureSetting === 'true' : port === 465,
    user,
    pass,
    from,
  };
}
