// SPDX-License-Identifier: MIT
'use client';

import { Button, CopyButton, Input, cn, useHope } from '@hopeui/ui';
import * as React from 'react';

/** User sentiment rating recorded by {@link FeedbackBar}. */
export type FeedbackRating = 'helpful' | 'not-helpful';

/** Structured feedback payload emitted by {@link FeedbackBar}. */
export interface FeedbackSubmission {
  messageId: string;
  rating: FeedbackRating;
  comment?: string;
}

/** Props for {@link FeedbackBar}. */
export interface FeedbackBarProps {
  messageId: string;
  copyText?: string;
  value?: FeedbackRating | null;
  defaultValue?: FeedbackRating | null;
  onSubmitFeedback?: (submission: FeedbackSubmission) => void;
  className?: string;
}

/**
 * Response feedback action bar providing helpful/unhelpful toggle buttons (`aria-pressed`),
 * optional clipboard copy, an expandable improvement comment form on negative feedback, and
 * a polite live-region confirmation (`role="status"`).
 */
export function FeedbackBar({
  messageId,
  copyText,
  value: controlledValue,
  defaultValue = null,
  onSubmitFeedback,
  className,
}: FeedbackBarProps) {
  const { messages } = useHope();
  const [internalRating, setInternalRating] = React.useState<FeedbackRating | null>(defaultValue);
  const [preCommentRating, setPreCommentRating] = React.useState<FeedbackRating | null>(
    defaultValue,
  );
  const [showCommentForm, setShowCommentForm] = React.useState(false);
  const [comment, setComment] = React.useState('');
  const [submittedNotice, setSubmittedNotice] = React.useState(false);

  const rating = controlledValue !== undefined ? controlledValue : internalRating;
  const notHelpfulActive = rating === 'not-helpful' || showCommentForm;

  const setRating = (next: FeedbackRating | null) => {
    if (controlledValue === undefined) {
      setInternalRating(next);
    }
  };

  const handleHelpful = () => {
    setRating('helpful');
    setPreCommentRating('helpful');
    setShowCommentForm(false);
    setSubmittedNotice(true);
    onSubmitFeedback?.({ messageId, rating: 'helpful' });
  };

  const handleNotHelpful = () => {
    if (!showCommentForm) {
      setPreCommentRating(rating);
    }
    setRating('not-helpful');
    setSubmittedNotice(false);
    setShowCommentForm(true);
  };

  const handleCancelComment = () => {
    setShowCommentForm(false);
    setComment('');
    if (controlledValue === undefined) {
      setInternalRating(preCommentRating);
    }
  };

  const handleSubmitComment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = comment.trim();
    onSubmitFeedback?.({
      messageId,
      rating: 'not-helpful',
      ...(trimmed.length > 0 ? { comment: trimmed } : {}),
    });
    setPreCommentRating('not-helpful');
    setShowCommentForm(false);
    setComment('');
    setSubmittedNotice(true);
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant={rating === 'helpful' ? 'default' : 'ghost'}
          aria-pressed={rating === 'helpful'}
          aria-label={messages.ai.feedbackHelpful}
          onClick={handleHelpful}
        >
          {messages.ai.feedbackHelpful}
        </Button>

        <Button
          type="button"
          size="sm"
          variant={notHelpfulActive ? 'destructive' : 'ghost'}
          aria-pressed={notHelpfulActive}
          aria-label={messages.ai.feedbackNotHelpful}
          onClick={handleNotHelpful}
        >
          {messages.ai.feedbackNotHelpful}
        </Button>

        {copyText !== undefined ? <CopyButton value={copyText} size="sm" variant="ghost" /> : null}

        <span role="status" aria-live="polite" className="text-xs text-fg-muted">
          {submittedNotice ? messages.ai.feedbackThanks : ''}
        </span>
      </div>

      {showCommentForm ? (
        <form
          onSubmit={handleSubmitComment}
          className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-panel-2 p-2"
        >
          <Input
            aria-label={messages.ai.feedbackPlaceholder}
            placeholder={messages.ai.feedbackPlaceholder}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                handleCancelComment();
              }
            }}
            className="h-8 flex-1 text-xs"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCancelComment}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                handleCancelComment();
              }
            }}
          >
            {messages.common.cancel}
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="default"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                handleCancelComment();
              }
            }}
          >
            {messages.ai.feedbackSubmit}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
FeedbackBar.displayName = 'FeedbackBar';
