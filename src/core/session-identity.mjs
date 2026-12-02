function nameKey(name) {
  return String(name ?? '').normalize().trim().replace(/\s+/g, ' ').replaceAll('’', "'").toLowerCase();
}

export function sessionNames(session) {
  return [session?.userName, ...(session?.formerUserNames || [])].filter(Boolean);
}

export function rememberUserName(session, name) {
  const previous = session.userName;
  if (previous && nameKey(previous) !== nameKey(name)) {
    session.formerUserNames = [previous, ...(session.formerUserNames || [])]
      .filter((former) => nameKey(former) !== nameKey(name));
  }
  session.userName = name;
}

// A short objection may question which of the names the user actually gave us applies.
export function questionedUserName(text, session) {
  if (!session?.history?.at(-1)?.userIdentity) return null;
  const objection = /^no[,]?\s+([^?]+)\?$/iu.exec(String(text ?? '').trim());
  if (!objection) return null;
  return sessionNames(session).find((name) => nameKey(name) === nameKey(objection[1])) || null;
}
