import { answerEditAction, editChatAction, newGameFromIdeaAction } from '@/app/play/actions';
import { BuildProgress } from './build-progress';
import { Icon } from './icon';
import { KidButton } from './kid-button';

export interface EditPanelProps {
  gameId: string;
  messages: { from: 'kid' | 'pixel'; text: string }[];
  /** The change waiting for a yes. */
  pending?: { category: 'minor' | 'extension'; summary: string };
  /** Set when Pixel just steered a request to "start a new game". */
  newGameIdea?: string;
  activeBuild?: { id: string; kind: string };
  failedEdit?: boolean;
}

const CATEGORY = {
  minor: { label: 'Small change', className: 'bg-mint/20 text-mint' },
  extension: { label: 'New stuff', className: 'bg-sky/20 text-sky' },
} as const;

/** Ask Pixel for a change after launch, see what kind of change it is, and say yes or no. */
export function EditPanel(props: EditPanelProps) {
  const { gameId, pending, activeBuild } = props;
  const recent = props.messages.slice(-6);
  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-6" data-testid="edit-panel">
      <h2 className="font-display text-2xl font-semibold">Change something</h2>
      {activeBuild && <BuildProgress buildId={activeBuild.id} kind={activeBuild.kind} />}
      {!activeBuild && props.failedEdit && (
        <p className="rounded-button bg-coral/15 px-4 py-3">
          The builders couldn&apos;t make that change work. Your game is still the same. Try asking
          a different way!
        </p>
      )}
      <ol className="flex flex-col gap-3" aria-label="Chat with Pixel about changes">
        {recent.map((m, i) => (
          <li
            key={i}
            className={`flex max-w-[85%] gap-3 rounded-card px-5 py-3 text-lg ${
              m.from === 'pixel' ? 'self-start bg-surface-raised' : 'self-end bg-sky text-on-sky'
            }`}
          >
            {m.from === 'pixel' && (
              <Icon name="sparkle" className="mt-1 size-6 shrink-0 text-spark" />
            )}
            <span>
              <span className="sr-only">{m.from === 'pixel' ? 'Pixel: ' : 'You: '}</span>
              {m.text}
            </span>
          </li>
        ))}
      </ol>

      {pending && !activeBuild && (
        <div
          className="flex flex-col gap-3 rounded-card border-4 border-spark p-4"
          data-testid="pending-edit"
        >
          <span
            className={`self-start rounded-full px-3 py-1 text-sm font-semibold ${CATEGORY[pending.category].className}`}
          >
            {CATEGORY[pending.category].label}
          </span>
          <p>{pending.summary}</p>
          <div className="flex flex-wrap gap-3">
            <form action={answerEditAction}>
              <input type="hidden" name="gameId" value={gameId} />
              <input type="hidden" name="answer" value="yes" />
              <KidButton type="submit" icon="sparkle" label="Yes, do it!" />
            </form>
            <form action={answerEditAction}>
              <input type="hidden" name="gameId" value={gameId} />
              <input type="hidden" name="answer" value="no" />
              <KidButton type="submit" icon="back" label="No thanks" variant="quiet" />
            </form>
          </div>
        </div>
      )}

      {props.newGameIdea && !activeBuild && (
        <form action={newGameFromIdeaAction} data-testid="new-game-offer">
          <input type="hidden" name="gameId" value={gameId} />
          <input type="hidden" name="idea" value={props.newGameIdea} />
          <KidButton type="submit" icon="plus" label="Start a new game" size="large" />
        </form>
      )}

      {!activeBuild && (
        <form action={editChatAction} className="flex flex-col gap-3 sm:flex-row">
          <input type="hidden" name="gameId" value={gameId} />
          <label className="sr-only" htmlFor="change">
            What do you want to change?
          </label>
          <input
            id="change"
            name="message"
            required
            maxLength={500}
            autoComplete="off"
            placeholder="What do you want to change?"
            className="min-h-target flex-1 rounded-button border-2 border-surface-raised bg-night px-4 text-lg text-ink placeholder:text-ink-muted focus:border-sky"
          />
          <KidButton type="submit" icon="chat" label="Ask Pixel" variant="sky" />
        </form>
      )}
    </section>
  );
}
