export function redactStudyGroupRecord(entity, row, user) {
  if (!row) return row;

  if (entity === 'StudyGroup') {
    const { creator_email, ...safeRow } = row;
    const output = user?.role === 'admin' ? row : safeRow;
    return { ...output, is_creator: creator_email === user?.email };
  }

  if (entity === 'StudyGroupMember') {
    const { user_email, ...safeRow } = row;
    const output = user?.role === 'admin' ? row : safeRow;
    return { ...output, is_current_user: user_email === user?.email };
  }

  return row;
}

export function redactCommentRecord(entity, row) {
  if (entity !== 'Comment' || !row) return row;
  const { author_email, ...safeRow } = row;
  return safeRow;
}

export function canReadUserRecord(requester, record) {
  return Boolean(requester && record && (
    requester.role === 'admin' || requester.id === record.id
  ));
}
