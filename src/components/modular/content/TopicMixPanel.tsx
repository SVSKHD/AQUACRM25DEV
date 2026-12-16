import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  LiquidButton,
  LiquidCheckbox,
  LiquidInput,
  LiquidPanel,
  LiquidTextarea,
} from "../../ui/liquid";
import {
  idFromLabel,
  keywordsFromText,
  slotPlan,
  type TopicMixSettings,
} from "../../../utils/topicMix";

// Blog Automation → Settings → Topic mix (server settings.topicMix): the
// share of daily blogs per product focus, with a live preview of which slot
// writes about what. Topics are asked for and picked within each slot's
// focus; the keywords also sort older topics saved without a focus.

type Props = {
  mix: TopicMixSettings;
  slots: { name: string }[];
  readOnly: boolean;
  err: (path: string) => string | undefined;
  change: (mutate: (mix: TopicMixSettings) => void) => void;
  numberValue: (value: string) => number;
};

function FieldNote({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
      {message}
    </p>
  );
}

// Keywords are typed as text; kept per focus while editing so commas and
// spaces don't jump around.
function KeywordsField({
  keywords,
  readOnly,
  error,
  onChange,
}: {
  keywords: string[];
  readOnly: boolean;
  error?: string;
  onChange: (list: string[]) => void;
}) {
  const joined = keywords.join(", ");
  const [text, setText] = useState(joined);
  useEffect(() => {
    setText((current) =>
      keywordsFromText(current).join(", ") === joined ? current : joined,
    );
  }, [joined]);
  return (
    <div className="min-w-0 sm:col-span-2">
      <LiquidTextarea
        label="Keywords (comma separated; also sorts older topics)"
        value={text}
        rows={2}
        disabled={readOnly}
        onChange={(e) => {
          setText(e.target.value);
          onChange(keywordsFromText(e.target.value));
        }}
      />
      <FieldNote message={error} />
    </div>
  );
}

export default function TopicMixPanel({
  mix,
  slots,
  readOnly,
  err,
  change,
  numberValue,
}: Props) {
  const total = mix.groups.reduce((sum, g) => sum + (g.weight || 0), 0);
  const plan = slotPlan(mix, slots);
  return (
    <div className="space-y-4">
      <LiquidCheckbox
        checked={mix.enabled}
        disabled={readOnly}
        onChange={(e) =>
          change((m) => {
            m.enabled = e.target.checked;
          })
        }
        label={
          <span>
            <strong>Steer blog topics by product</strong>. Off: Claude picks
            topics from any area.
          </span>
        }
      />

      {mix.enabled && (
        <LiquidPanel className="p-3 text-sm text-neutral-700 dark:text-white/75">
          <p className="font-semibold text-neutral-950 dark:text-white">
            Each day ({slots.length} slot{slots.length === 1 ? "" : "s"}):
          </p>
          <ul className="mt-1 space-y-0.5">
            {plan.map((p) => (
              <li key={p.slot}>
                <span className="capitalize">{p.slot}</span> →{" "}
                {p.group ? p.group.label : "any topic"}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-600 dark:text-white/60">
            Spare posts take whichever focus is furthest below its share. If no
            fresh topic can be found for a focus, the slot uses any topic so it
            still gets a blog (shown in the job's history).
          </p>
        </LiquidPanel>
      )}

      {mix.groups.map((group, index) => (
        <LiquidPanel key={group.id} className="space-y-3 p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
            <div className="min-w-0">
              <LiquidInput
                label="Focus"
                value={group.label}
                maxLength={80}
                disabled={readOnly}
                onChange={(e) =>
                  change((m) => {
                    m.groups[index].label = e.target.value;
                  })
                }
              />
              <FieldNote
                message={
                  err(`topicMix.groups.${index}.label`) ||
                  err(`topicMix.groups.${index}.id`)
                }
              />
            </div>
            <div className="min-w-0">
              <LiquidInput
                label={`Share${total ? ` (${Math.round(((group.weight || 0) / total) * 100)} %)` : ""}`}
                type="number"
                min={0}
                max={100}
                value={String(group.weight)}
                disabled={readOnly}
                onChange={(e) =>
                  change((m) => {
                    m.groups[index].weight = numberValue(e.target.value);
                  })
                }
              />
              <FieldNote message={err(`topicMix.groups.${index}.weight`)} />
            </div>
            <div className="min-w-0 sm:col-span-2">
              <LiquidInput
                label="What these blogs cover (told to Claude)"
                value={group.brief}
                maxLength={300}
                disabled={readOnly}
                onChange={(e) =>
                  change((m) => {
                    m.groups[index].brief = e.target.value;
                  })
                }
              />
              <FieldNote message={err(`topicMix.groups.${index}.brief`)} />
            </div>
            <KeywordsField
              keywords={group.keywords}
              readOnly={readOnly}
              error={err(`topicMix.groups.${index}.keywords`)}
              onChange={(list) =>
                change((m) => {
                  m.groups[index].keywords = list;
                })
              }
            />
          </div>
          {!readOnly && mix.groups.length > 1 && (
            <LiquidButton
              type="button"
              variant="ghost"
              onClick={() =>
                change((m) => {
                  m.groups.splice(index, 1);
                })
              }
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove this focus
            </LiquidButton>
          )}
        </LiquidPanel>
      ))}
      <FieldNote message={err("topicMix.groups")} />
      {!readOnly && mix.groups.length < 6 && (
        <LiquidButton
          type="button"
          variant="soft"
          onClick={() =>
            change((m) => {
              m.groups.push({
                id: idFromLabel(
                  "New focus",
                  m.groups.map((g) => g.id),
                ),
                label: "New focus",
                weight: 0,
                brief: "",
                keywords: [],
              });
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add a focus
        </LiquidButton>
      )}
    </div>
  );
}
