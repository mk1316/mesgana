export const SUPPORT_EMAIL = 'support@mesgana.com';
// Use the www address: the bare domain redirects, which would drop the message
export const FEEDBACK_URL =
  process.env.EXPO_PUBLIC_FEEDBACK_URL || 'https://www.mesgana.com/api/feedback';

export const FEEDBACK_TYPES = ['problem', 'suggestion', 'lyrics', 'missing_hymn'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const MAX_MESSAGE_LENGTH = 2000;

export interface Feedback {
  type: FeedbackType;
  message: string;
  contact?: string;
  hymnNumber?: string;
  appVersion: string;
  device: string;
}

const SUBJECTS: Record<FeedbackType, string> = {
  problem: 'Problem',
  suggestion: 'Suggestion',
  lyrics: 'Wrong lyrics',
  missing_hymn: 'Missing hymn',
};

export function feedbackMailUrl(feedback: Feedback): string {
  const hymn = feedback.hymnNumber ? ` (hymn ${feedback.hymnNumber})` : '';
  const subject = `Mesgana feedback: ${SUBJECTS[feedback.type]}${hymn}`;
  const contact = feedback.contact ? `Contact: ${feedback.contact}\n` : '';
  const body = `${feedback.message}\n\n---\n${contact}App version: ${feedback.appVersion}\nPhone: ${feedback.device}`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** True only when the server confirms it took the message; a page or redirect doesn't count. */
export async function submitFeedback(
  feedback: Feedback,
  { url = FEEDBACK_URL, timeoutMs = 15000 } = {}
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(feedback),
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result?.ok === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
