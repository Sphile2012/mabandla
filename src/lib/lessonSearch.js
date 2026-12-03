export function matchesLessonSearch(video, query, dateRange = {}) {
  const searchableText = [
    video.title,
    video.description,
    video.topic,
    video.grade,
    video.tier,
  ].filter(Boolean).join(' ').toLowerCase();
  const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchesWords = terms.every((term) => searchableText.includes(term));
  const lessonDate = String(video.created_date || video.created_at || '').slice(0, 10);
  const matchesDateFrom = !dateRange.from || lessonDate >= dateRange.from;
  const matchesDateTo = !dateRange.to || lessonDate <= dateRange.to;

  return matchesWords && matchesDateFrom && matchesDateTo;
}
