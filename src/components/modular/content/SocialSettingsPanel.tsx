import { useEffect, useState } from "react";
import {
  LiquidCheckbox,
  LiquidInput,
  LiquidSelect,
  LiquidTextarea,
} from "../../ui/liquid";
import type { SocialSettings } from "../../../utils/socialV2";
import { PROVIDER_LABELS, SLOT_LABELS } from "../../../utils/socialV2";
import { ENCODING_PROFILES } from "../../../utils/socialReels";
import { TRANSITIONS } from "../../../utils/reelSlides";

// Blog Automation → Settings → Social media (server: settings.social).
// Nothing here publishes by itself: every post still needs approval, and a
// time only applies to a post a person scheduled.

type Props = {
  social: SocialSettings;
  readOnly: boolean;
  err: (path: string) => string | undefined;
  change: (mutate: (social: SocialSettings) => void) => void;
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

const PROVIDERS = ["aureon", "cloudinary"];

export default function SocialSettingsPanel({
  social,
  readOnly,
  err,
  change,
  numberValue,
}: Props) {
  // Hosts are edited as text (one per line) and stored as a list.
  const [hostsText, setHostsText] = useState(
    social.audio.importHosts.join("\n"),
  );
  const joined = social.audio.importHosts.join("\n");
  useEffect(() => {
    setHostsText((text) =>
      text.split(/\s+/).filter(Boolean).join("\n") === joined ? text : joined,
    );
  }, [joined]);

  const order = social.audio.providerOrder;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
          Reels and Stories
        </h4>
        <LiquidCheckbox
          checked={social.reels.automatic}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.reels.automatic = e.target.checked;
            })
          }
          label={
            <span>
              <strong>Automatic posts are Reels</strong> (1080×1920 artwork, 10
              s still image with audio from the Audio Library). Off: square
              picture drafts as before. Costs a bit more per picture.
            </span>
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <LiquidInput
              label="Reel length (seconds)"
              type="number"
              min={5}
              max={90}
              value={String(social.reels.durationSec)}
              disabled={readOnly}
              onChange={(e) =>
                change((s) => {
                  s.reels.durationSec = numberValue(e.target.value);
                })
              }
            />
            <FieldNote message={err("social.reels.durationSec")} />
          </div>
        </div>
        <LiquidCheckbox
          checked={social.reels.audioFade}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.reels.audioFade = e.target.checked;
            })
          }
          label="Short audio fade in and out on automatic picks"
        />
        <LiquidCheckbox
          checked={social.reels.shareToFeed}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.reels.shareToFeed = e.target.checked;
            })
          }
          label="Show Reels in the main feed too"
        />
        <LiquidCheckbox
          checked={social.reels.publishStory}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.reels.publishStory = e.target.checked;
            })
          }
          label="After a post is published, also post it as a Story by default (Reels: the video; picture posts: the picture). Each post can change this before publishing."
        />
        <LiquidCheckbox
          checked={social.reels.allowSilentPublish}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.reels.allowSilentPublish = e.target.checked;
            })
          }
          label={
            <span>
              Allow Reels <strong>without audio</strong> (on by default). When
              no licensed track fits, an automatic Reel is made silent instead
              of waiting. Off: such Reels wait for a track.
            </span>
          }
        />
        {(social.reels.silentTrack !== undefined ||
          social.reels.profile !== undefined) && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {social.reels.silentTrack !== undefined && (
              <LiquidSelect
                label="Silent Reels carry"
                value={social.reels.silentTrack}
                disabled={readOnly}
                onChange={(e) =>
                  change((s) => {
                    s.reels.silentTrack = e.target.value as "aac" | "none";
                  })
                }
              >
                <option value="aac">
                  A silent audio track (most compatible)
                </option>
                <option value="none">No audio stream (video only)</option>
              </LiquidSelect>
            )}
            {social.reels.profile !== undefined && (
              <LiquidSelect
                label="Video encoding"
                value={social.reels.profile}
                disabled={readOnly}
                onChange={(e) =>
                  change((s) => {
                    s.reels.profile = e.target
                      .value as (typeof ENCODING_PROFILES)[number]["id"];
                  })
                }
              >
                {ENCODING_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </LiquidSelect>
            )}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
          Suggested publish times (India time)
        </h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Object.entries(social.publishTimes).map(([slot, time]) => (
            <div key={slot} className="min-w-0">
              <LiquidInput
                label={SLOT_LABELS[slot] || slot}
                type="time"
                value={time}
                disabled={readOnly}
                onChange={(e) =>
                  change((s) => {
                    s.publishTimes[slot] = e.target.value;
                  })
                }
              />
              <FieldNote message={err(`social.publishTimes.${slot}`)} />
            </div>
          ))}
        </div>
        <p className="text-xs text-neutral-600 dark:text-white/60">
          Offered as one-click times when scheduling. A post is only published
          when someone schedules or publishes it.
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
          Audio Library storage
        </h4>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1].map((index) => (
            <LiquidSelect
              key={index}
              label={index === 0 ? "First choice" : "Fallback"}
              value={order[index] || ""}
              disabled={readOnly}
              onChange={(e) =>
                change((s) => {
                  const next = [...s.audio.providerOrder];
                  if (e.target.value) next[index] = e.target.value;
                  else next.splice(index, 1);
                  s.audio.providerOrder = next.filter(Boolean);
                })
              }
            >
              {index === 1 && <option value="">None</option>}
              {PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_LABELS[p] || p}
                </option>
              ))}
            </LiquidSelect>
          ))}
        </div>
        <FieldNote message={err("social.audio.providerOrder")} />
        <div className="min-w-0">
          <LiquidTextarea
            label="Trusted sites for importing audio by link (one host per line)"
            value={hostsText}
            rows={3}
            disabled={readOnly}
            placeholder="cdn.example-music-library.com"
            onChange={(e) => {
              setHostsText(e.target.value);
              const hosts = e.target.value
                .split(/\s+/)
                .map((h) => h.trim().toLowerCase())
                .filter(Boolean);
              change((s) => {
                s.audio.importHosts = hosts;
              });
            }}
          />
          <FieldNote message={err("social.audio.importHosts")} />
          <p className="mt-1 text-xs text-neutral-600 dark:text-white/60">
            Only sites you have a licence from. Empty: importing by link is off.
          </p>
        </div>
      </div>

      {social.reels.slides && (
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
            Slide Reels (blog posts)
          </h4>
          <LiquidCheckbox
            checked={social.reels.slides.enabled}
            disabled={readOnly}
            onChange={(e) =>
              change((s) => {
                if (s.reels.slides) s.reels.slides.enabled = e.target.checked;
              })
            }
            label={
              <span>
                <strong>Make automatic blog Reels as slides</strong>: slide 1
                asks the blog&apos;s question and answers it underneath; the
                next slide gives 2–3 practical points from the blog. The app
                draws the words and the real logo; GPT Image makes photographs
                only. Needs automatic Reels and the editorial layout. If the
                slides don&apos;t pass their checks, the Reel is a single
                picture as before.
              </span>
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <LiquidSelect
                label="Slides per Reel"
                value={String(social.reels.slides.count)}
                disabled={readOnly || !social.reels.slides.enabled}
                onChange={(e) =>
                  change((s) => {
                    if (s.reels.slides)
                      s.reels.slides.count = Number(e.target.value);
                  })
                }
              >
                <option value="2">2 (recommended, about 13 s)</option>
                <option value="3">3 (about 15 s)</option>
              </LiquidSelect>
              <FieldNote message={err("social.reels.slides.count")} />
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Seconds per slide"
                value={
                  social.reels.slides.slideSec === null
                    ? "auto"
                    : String(social.reels.slides.slideSec)
                }
                disabled={readOnly || !social.reels.slides.enabled}
                onChange={(e) =>
                  change((s) => {
                    if (s.reels.slides)
                      s.reels.slides.slideSec =
                        e.target.value === "auto"
                          ? null
                          : Number(e.target.value);
                  })
                }
              >
                <option value="auto">Automatic (7 s for 2, 5.5 s for 3)</option>
                {[4, 5, 5.5, 6, 7, 8, 9, 10].map((s) => (
                  <option key={s} value={s}>
                    {s} s
                  </option>
                ))}
              </LiquidSelect>
              <FieldNote message={err("social.reels.slides.slideSec")} />
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Transition"
                value={social.reels.slides.transition}
                disabled={readOnly || !social.reels.slides.enabled}
                onChange={(e) =>
                  change((s) => {
                    if (s.reels.slides)
                      s.reels.slides.transition = e.target
                        .value as typeof social.reels.slides.transition;
                  })
                }
              >
                {TRANSITIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </LiquidSelect>
            </div>
            <div className="min-w-0">
              <LiquidSelect
                label="Transition length"
                value={String(social.reels.slides.transitionSec)}
                disabled={
                  readOnly ||
                  !social.reels.slides.enabled ||
                  social.reels.slides.transition === "cut"
                }
                onChange={(e) =>
                  change((s) => {
                    if (s.reels.slides)
                      s.reels.slides.transitionSec = Number(e.target.value);
                  })
                }
              >
                {[0.4, 0.6, 0.8, 1, 1.2].map((s) => (
                  <option key={s} value={s}>
                    {s} s
                  </option>
                ))}
              </LiquidSelect>
              <FieldNote message={err("social.reels.slides.transitionSec")} />
            </div>
          </div>
          <LiquidCheckbox
            checked={social.reels.slides.extraPictures}
            disabled={readOnly || !social.reels.slides.enabled}
            onChange={(e) =>
              change((s) => {
                if (s.reels.slides)
                  s.reels.slides.extraPictures = e.target.checked;
              })
            }
            label="Let a takeaway slide get its own photo when Claude asks for one (one more paid picture, checked). Off: takeaway slides use a close-up or crop of slide 1's photo, which costs nothing."
          />
        </div>
      )}

      {social.creative && (
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
            Picture design (Instagram, festivals, Image studio)
          </h4>
          <LiquidCheckbox
            checked={social.creative.editorial}
            disabled={readOnly}
            onChange={(e) =>
              change((s) => {
                if (s.creative) s.creative.editorial = e.target.checked;
              })
            }
            label={
              <span>
                <strong>Editorial layout</strong>: Claude picks one of eight
                styles, the products and the subjects the topic needs (a cat and
                bowl for pets, resin beads for resin); the layout below sets how
                text and the real Aquakart logo sit on the photo. Off: the
                earlier square design. Blog banners don't change.
              </span>
            }
          />
          <LiquidCheckbox
            checked={social.creative.productReferences}
            disabled={readOnly || !social.creative.editorial}
            onChange={(e) =>
              change((s) => {
                if (s.creative) s.creative.productReferences = e.target.checked;
              })
            }
            label="Give GPT Image the real catalogue photo of the product (up to 2) so it draws the right product"
          />
          <LiquidCheckbox
            checked={social.creative.visualCheck}
            disabled={readOnly || !social.creative.editorial}
            onChange={(e) =>
              change((s) => {
                if (s.creative) s.creative.visualCheck = e.target.checked;
              })
            }
            label={
              <span>
                <strong>Check each picture with Claude</strong> before it is
                used (right product, shown clearly, people only when needed, no
                made-up text or logos). One extra Claude call per picture.
              </span>
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {social.creative.layout && (
              <div className="min-w-0">
                <LiquidSelect
                  label="Layout"
                  value={social.creative.layout}
                  disabled={readOnly || !social.creative.editorial}
                  onChange={(e) =>
                    change((s) => {
                      if (s.creative)
                        s.creative.layout = e.target.value as
                          | "cinematic"
                          | "editorial";
                    })
                  }
                >
                  <option value="cinematic">
                    Cinematic (photo card, small text, logo watermark)
                  </option>
                  <option value="editorial">Editorial (navy band)</option>
                </LiquidSelect>
                <p className="mt-1 text-xs text-neutral-600 dark:text-white/60">
                  Cinematic: the photo fills a rounded card, text covers at most
                  15 % of the picture, the domain sits in the middle of the
                  bottom row, the real logo bottom right and a 10 % logo
                  watermark behind the text. Slide Reels need their own second
                  photo or are flagged for review.
                </p>
              </div>
            )}
            <div className="min-w-0">
              <LiquidInput
                label="Pictures to try when the check turns one down"
                type="number"
                min={1}
                max={3}
                value={String(social.creative.maxImageTries)}
                disabled={
                  readOnly ||
                  !social.creative.editorial ||
                  !social.creative.visualCheck
                }
                onChange={(e) =>
                  change((s) => {
                    if (s.creative)
                      s.creative.maxImageTries = numberValue(e.target.value);
                  })
                }
              />
              <FieldNote message={err("social.creative.maxImageTries")} />
            </div>
          </div>
          <p className="text-xs text-neutral-600 dark:text-white/60">
            Each try is one paid picture within the image budget and daily
            limit. When every try is turned down the post stops with the reason
            instead of using the picture.
          </p>
        </div>
      )}

      {social.music && (
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
            Music for Reels
          </h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <LiquidSelect
                label="Music comes from"
                value={social.music.provider}
                disabled={readOnly}
                onChange={(e) =>
                  change((s) => {
                    if (s.music)
                      s.music.provider = e.target.value as "aureon" | "library";
                  })
                }
              >
                <option value="aureon">Aureon Music (direct)</option>
                <option value="library">Audio Library (older uploads)</option>
              </LiquidSelect>
            </div>
          </div>
          <p className="text-xs text-neutral-600 dark:text-white/60">
            Aureon Music is used only once its address and key are saved under
            Providers and keys. Aquakart makes the silent Reel first; Aureon
            then adds the music to that same video.
          </p>
          <LiquidCheckbox
            checked={social.music.autoSelect}
            disabled={readOnly || social.music.provider !== "aureon"}
            onChange={(e) =>
              change((s) => {
                if (s.music) s.music.autoSelect = e.target.checked;
              })
            }
            label={
              <span>
                <strong>Pick music automatically</strong> for automatic Reels
                (from the topic, mood and length; licensed tracks only). Off:
                Reels stay silent unless someone picks a track.
              </span>
            }
          />
          <LiquidCheckbox
            checked={social.music.silentFallback}
            disabled={readOnly || social.music.provider !== "aureon"}
            onChange={(e) =>
              change((s) => {
                if (s.music) s.music.silentFallback = e.target.checked;
              })
            }
            label={
              <span>
                <strong>Keep the silent Reel when music fails</strong> (no
                track, wrong key, service down, mixing failed). Off: the video
                fails and is tried again later instead.
              </span>
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <LiquidInput
                label="Wait for Aureon (seconds)"
                type="number"
                min={60}
                max={600}
                value={String(social.music.renderWaitSec)}
                disabled={readOnly || social.music.provider !== "aureon"}
                onChange={(e) =>
                  change((s) => {
                    if (s.music)
                      s.music.renderWaitSec = numberValue(e.target.value);
                  })
                }
              />
              <FieldNote message={err("social.music.renderWaitSec")} />
            </div>
            <div className="min-w-0">
              <LiquidInput
                label="Music volume (1 = unchanged)"
                type="number"
                min={0.1}
                max={2}
                step={0.1}
                value={String(social.music.volume)}
                disabled={readOnly || social.music.provider !== "aureon"}
                onChange={(e) =>
                  change((s) => {
                    if (s.music) s.music.volume = numberValue(e.target.value);
                  })
                }
              />
              <FieldNote message={err("social.music.volume")} />
            </div>
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Brand tone sent with each request"
              value={social.music.brandTone}
              maxLength={200}
              disabled={readOnly || social.music.provider !== "aureon"}
              onChange={(e) =>
                change((s) => {
                  if (s.music) s.music.brandTone = e.target.value;
                })
              }
            />
            <FieldNote message={err("social.music.brandTone")} />
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
          Cloudinary cleanup
        </h4>
        <LiquidCheckbox
          checked={social.cleanup.enabled}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.cleanup.enabled = e.target.checked;
            })
          }
          label="Remove temporary social media from Cloudinary once the Reel and the Story are both published and checked"
        />
        <LiquidCheckbox
          checked={social.cleanup.dryRun}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.cleanup.dryRun = e.target.checked;
            })
          }
          label={
            <span>
              <strong>Dry run</strong>: only report what would be deleted. Leave
              on until you have reviewed the weekly report in Jobs → Social
              Media Storage Cleanup.
            </span>
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <LiquidInput
              label="Keep unused files at least (days)"
              type="number"
              min={1}
              max={90}
              value={String(social.cleanup.graceDays)}
              disabled={readOnly}
              onChange={(e) =>
                change((s) => {
                  s.cleanup.graceDays = numberValue(e.target.value);
                })
              }
            />
            <FieldNote message={err("social.cleanup.graceDays")} />
          </div>
        </div>
        <p className="text-xs text-neutral-600 dark:text-white/60">
          Never deleted: blog, product and category images, logos, the Audio
          Library, images another post uses, and posts that are pending, failed
          or uncertain.
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-bold text-neutral-950 dark:text-white">
          Social SEO
        </h4>
        <LiquidCheckbox
          checked={social.seo.enabled}
          disabled={readOnly}
          onChange={(e) =>
            change((s) => {
              s.seo.enabled = e.target.checked;
            })
          }
          label="Research hashtags for new posts (never blocks a post)"
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <LiquidInput
              label="Hashtags to suggest"
              type="number"
              min={3}
              max={30}
              value={String(social.seo.maxHashtags)}
              disabled={readOnly}
              onChange={(e) =>
                change((s) => {
                  s.seo.maxHashtags = numberValue(e.target.value);
                })
              }
            />
            <FieldNote message={err("social.seo.maxHashtags")} />
          </div>
          <div className="min-w-0">
            <LiquidInput
              label="Location"
              value={social.seo.location}
              maxLength={60}
              disabled={readOnly}
              onChange={(e) =>
                change((s) => {
                  s.seo.location = e.target.value;
                })
              }
            />
            <FieldNote message={err("social.seo.location")} />
          </div>
        </div>
        <p className="text-xs text-neutral-600 dark:text-white/60">
          Competitor Instagram business accounts (read through Meta's Business
          Discovery API when the app has permission; empty = not researched):
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {social.seo.competitors.map((c, index) => (
            <div key={c.name} className="min-w-0">
              <LiquidInput
                label={`${c.name} username`}
                value={c.username}
                maxLength={30}
                disabled={readOnly}
                placeholder="username"
                onChange={(e) =>
                  change((s) => {
                    s.seo.competitors[index].username = e.target.value.trim();
                  })
                }
              />
              <FieldNote
                message={err(`social.seo.competitors.${index}.username`)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
