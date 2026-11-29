import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Send, Trash2, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MarkdownContent } from '../components/ui/MarkdownContent';
import { Button, Card, CardContent, Input, Label, LoadingSpinner } from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import { useUIStore } from '../stores/uiStore';
import type { AIChatMessage } from '../types/api';

interface SendChatResponse {
  userMessage: AIChatMessage;
  assistantMessage: AIChatMessage;
}

export function AIAssistantPage() {
  const queryClient = useQueryClient();
  const { selectedLocationId } = useUIStore();
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['ai-chat'],
    queryFn: () => apiRequest<{ messages: AIChatMessage[] }>('/ai/chat'),
  });

  const messages = data?.messages ?? [];

  const sendMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest<SendChatResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message, locationId: selectedLocationId ?? undefined }),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData<{ messages: AIChatMessage[] }>(['ai-chat'], (prev) => ({
        messages: [...(prev?.messages ?? []), res.userMessage, res.assistantMessage],
      }));
      setInput('');
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => apiRequest<{ cleared: boolean }>('/ai/chat', { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.setQueryData<{ messages: AIChatMessage[] }>(['ai-chat'], { messages: [] });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length, sendMutation.isPending]);

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate(trimmed);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">AirWise AI Assistant</h1>
          <p className="text-sm text-slate-600">
            Ask questions grounded in your current AQI, weather, forecast, and household context.
          </p>
        </div>
        {messages.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => clearMutation.mutate()}
            disabled={clearMutation.isPending}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear chat
          </Button>
        )}
      </div>

      <Card className="flex flex-1 flex-col overflow-hidden">
        <CardContent
          aria-live="polite"
          aria-label="Conversation history"
          className="flex-1 space-y-4 overflow-y-auto pt-5"
        >
          {isLoading ? (
            <LoadingSpinner label="Loading conversation..." />
          ) : isError ? (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p>{error instanceof Error ? error.message : 'Unable to load conversation history.'}</p>
              <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>
                Retry
              </Button>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-600">
              Ask a question below to get started.
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-800"
                    aria-hidden="true"
                  >
                    <Bot className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-sky-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <span className="sr-only">
                    {msg.role === 'user' ? 'You said: ' : 'AirWise Assistant: '}
                  </span>
                  {msg.role === 'assistant' ? (
                    <MarkdownContent content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  )}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2 border-t border-slate-300 pt-1.5 text-[11px] text-slate-600">
                      Sources: {msg.sources.join(' • ')}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-800"
                    aria-hidden="true"
                  >
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))
          )}
          {sendMutation.isPending && (
            <div role="status" className="text-xs text-slate-600">
              AirWise is analyzing current data...
            </div>
          )}
          {sendMutation.isError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {sendMutation.error instanceof Error
                ? sendMutation.error.message
                : 'Failed to send message. Please try again.'}
            </div>
          )}
          <div ref={messagesEndRef} />
        </CardContent>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-end gap-2 border-t border-slate-200 bg-white p-4"
        >
          <div className="flex-1">
            <Label htmlFor="ai-chat-input" className="sr-only">
              Ask AirWise AI Assistant
            </Label>
            <Input
              id="ai-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about outdoor workouts, window ventilation, indoor air, or commute..."
            />
          </div>
          <Button type="submit" disabled={sendMutation.isPending || !input.trim()}>
            <Send className="h-4 w-4" aria-hidden="true" />
            Send
          </Button>
        </form>
      </Card>
    </div>
  );
}
