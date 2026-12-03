import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/AuthContext';
import { prince } from '@/api/princeClient';

export default function StudyAssistant() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  if (!user) return null;

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isSending) return;

    const nextMessages = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setDraft('');
    setError('');
    setIsSending(true);

    try {
      const { reply } = await prince.functions.chatAssistant(nextMessages.slice(-10));
      setMessages((current) => [...current, { role: 'assistant', content: reply }]);
    } catch (requestError) {
      setError(requestError.message || 'The study assistant could not respond. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {!open && (
        <Button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open study assistant"
          className="fixed bottom-20 right-4 z-[60] h-12 rounded-full bg-violet-600 px-5 text-white shadow-lg hover:bg-violet-700 md:bottom-6"
        >
          <MessageCircle className="mr-2 h-5 w-5" />
          Need help?
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85vh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-5 py-4">
            <DialogTitle>Study assistant</DialogTitle>
            <p className="text-sm text-muted-foreground">Ask a maths question or get help finding your way around.</p>
          </DialogHeader>

          <div className="min-h-48 flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
            {messages.length === 0 && (
              <p className="rounded-xl bg-muted p-3 text-sm text-foreground">
                I can explain a maths concept, help you work through a problem, or point you to the right part of the academy.
              </p>
            )}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-sm ${
                  message.role === 'user'
                    ? 'ml-auto bg-violet-600 text-white'
                    : 'bg-muted text-foreground'
                }`}
              >
                {message.content}
              </div>
            ))}
            {isSending && <p className="text-sm text-muted-foreground" role="status">Thinking…</p>}
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={sendMessage} className="flex items-end gap-2 border-t p-4">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write your question…"
              aria-label="Message the study assistant"
              maxLength={2000}
              rows={2}
              className="max-h-32 min-h-12 resize-y"
            />
            <Button type="submit" size="icon" aria-label="Send message" disabled={!draft.trim() || isSending}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
