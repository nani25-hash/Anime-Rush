import React, { useEffect, useRef, useState } from 'react';
import {
  COMPANION_CATALOG,
  HERO_CATALOG,
  SHOP_ITEMS,
  UPGRADE_CATALOG,
  getCompanionById,
  getHeroById,
} from '../config/catalog';
import { getCachedThumbnail, subscribeThumbnails } from '../game/thumbnailStore';
import { GachaDrawResult, PlayerProfile, PurchaseEvent } from '../types/game';
import {
  BoltIcon,
  ChestIcon,
  CoinIcon,
  GemIcon,
  MagnetIcon,
  PawIcon,
  SakuraIcon,
  ShieldIcon,
} from './Icons';

interface SparkleSpec {
  id: number;
  dx: string;
  dy: string;
  delay: string;
  size: number;
}

const SPARKLES: SparkleSpec[] = [
  { id: 0, dx: '-92px', dy: '-74px', delay: '0.04s', size: 10 },
  { id: 1, dx: '96px', dy: '-68px', delay: '0.08s', size: 9 },
  { id: 2, dx: '-108px', dy: '14px', delay: '0.10s', size: 8 },
  { id: 3, dx: '108px', dy: '18px', delay: '0.06s', size: 11 },
  { id: 4, dx: '-74px', dy: '84px', delay: '0.12s', size: 9 },
  { id: 5, dx: '78px', dy: '82px', delay: '0.14s', size: 8 },
  { id: 6, dx: '0px', dy: '-104px', delay: '0.02s', size: 11 },
  { id: 7, dx: '0px', dy: '96px', delay: '0.11s', size: 8 },
];

export type LootSoundKind = 'coins' | 'gems' | 'boost' | 'unlock';

export interface ShowcaseLootChip {
  label: string;
  color: string;
  iconKind?: 'coins' | 'gems' | 'sakura';
}

export interface ShowcaseBadge {
  label: string;
  tone?: 'passive' | 'active' | 'gold';
}

export interface ShowcaseUpgradeProgress {
  level: number;
  max: number;
  stat: string;
}

export interface ChestRevealItem {
  id: string;
  soundKind: LootSoundKind;
  kicker: string;
  rarityLabel?: string | null;
  title: string;
  subtitle: string;
  shortLabel: string;
  accent: string;
  thumbUrl?: string;
  visual: React.ReactNode;
  miniIcon: React.ReactNode;
  autoEquipped?: boolean;
  badges?: ShowcaseBadge[];
}

export interface ShowcaseDialogProps {
  modalKey: string;
  kicker: string;
  rarityLabel?: string | null;
  accent: string;
  title: string;
  subtitle: string;
  thumbUrl?: string;
  visualFallback: React.ReactNode;
  autoEquipped?: boolean;
  stockLabel?: string | null;
  upgradeProgress?: ShowcaseUpgradeProgress | null;
  lootChips?: ShowcaseLootChip[] | null;
  badges?: ShowcaseBadge[];
  ctaLabel?: string;
  backdropTestId?: string;
  cardTestId?: string;
  closeBtnTestId?: string;
  onClose: () => void;
}

export const ShowcaseDialog: React.FC<ShowcaseDialogProps> = ({
  modalKey,
  kicker,
  rarityLabel,
  accent,
  title,
  subtitle,
  thumbUrl,
  visualFallback,
  autoEquipped = false,
  stockLabel = null,
  upgradeProgress = null,
  lootChips = null,
  badges = [],
  ctaLabel = 'CONTINUER !',
  backdropTestId = 'purchase-showcase-modal',
  cardTestId,
  closeBtnTestId = 'close-purchase-showcase',
  onClose,
}) => {
  return (
    <div
      className="purchase-showcase-backdrop interactive"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={backdropTestId}
    >
      <div
        key={modalKey}
        className="purchase-showcase-card"
        style={{ '--showcase-accent': accent } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
        data-testid={cardTestId}
      >
        <div className="purchase-showcase-kicker-row">
          <span className="purchase-showcase-kicker">{kicker}</span>
          {rarityLabel && (
            <span
              className="purchase-showcase-rarity"
              style={{ borderColor: accent, color: accent }}
            >
              {rarityLabel}
            </span>
          )}
        </div>

        <div className="purchase-showcase-stage">
          <div className="purchase-showcase-rays" aria-hidden="true" />
          <div className="purchase-showcase-halo" aria-hidden="true" />
          {SPARKLES.map((sp) => (
            <span
              key={sp.id}
              className="purchase-showcase-sparkle"
              aria-hidden="true"
              style={
                {
                  '--dx': sp.dx,
                  '--dy': sp.dy,
                  '--delay': sp.delay,
                  width: `${sp.size}px`,
                  height: `${sp.size}px`,
                } as React.CSSProperties
              }
            />
          ))}

          <div className="purchase-showcase-pedestal">
            {thumbUrl ? (
              <img src={thumbUrl} alt={title} className="purchase-showcase-thumb" />
            ) : (
              visualFallback
            )}
          </div>
        </div>

        <div className="purchase-showcase-copy">
          <h2 className="purchase-showcase-title">{title}</h2>
          <p className="purchase-showcase-sub">{subtitle}</p>
        </div>

        {autoEquipped && (
          <div className="purchase-showcase-equipped" data-testid="purchase-equipped-badge">
            <span>ÉQUIPÉ AUTOMATIQUEMENT ✓</span>
          </div>
        )}

        {stockLabel && <div className="purchase-showcase-stock tabular">{stockLabel}</div>}

        {upgradeProgress && (
          <div className="purchase-showcase-upgrade-box">
            <div
              className="upgrade-segments"
              aria-label={`Niveau ${upgradeProgress.level} sur ${upgradeProgress.max}`}
            >
              {Array.from({ length: upgradeProgress.max }, (_, idx) => (
                <span
                  key={idx}
                  className={`upgrade-seg ${idx < upgradeProgress.level ? 'filled' : ''}`}
                />
              ))}
            </div>
            <span className="purchase-showcase-upgrade-stat tabular">
              Effet actuel : {upgradeProgress.stat}
            </span>
          </div>
        )}

        {lootChips && lootChips.length > 0 && (
          <div className="purchase-showcase-loot-row">
            {lootChips.map((item) => (
              <span
                key={item.label}
                className="purchase-showcase-loot-chip tabular"
                style={{ borderColor: `${item.color}88`, color: item.color }}
              >
                {item.iconKind === 'coins' && <CoinIcon size={14} />}
                {item.iconKind === 'gems' && <GemIcon size={14} />}
                {item.iconKind === 'sakura' && <SakuraIcon size={14} />}
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        )}

        {badges.length > 0 && (
          <div className="purchase-showcase-perks">
            {badges.map((b) => (
              <div key={b.label} className={`purchase-showcase-perk ${b.tone ?? 'passive'}`}>
                {b.tone === 'passive' ? <ShieldIcon size={14} /> : <BoltIcon size={14} />}
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="purchase-showcase-cta"
          onClick={onClose}
          data-testid={closeBtnTestId}
        >
          <span>{ctaLabel}</span>
        </button>
      </div>
    </div>
  );
};

interface AnimatedChestBoxProps {
  variant: 'chest' | 'capsule';
  isOpen: boolean;
  accent: string;
}

const AnimatedChestBox: React.FC<AnimatedChestBoxProps> = ({ variant, isOpen, accent }) => {
  if (variant === 'capsule') {
    return (
      <div className={`chest-box-wrap ${isOpen ? 'open' : 'shaking'}`}>
        {isOpen && <div className="chest-interior-beam" aria-hidden="true" />}
        <svg
          className={`chest-box-svg ${isOpen ? 'open' : 'shaking'}`}
          viewBox="0 0 120 110"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="cap-top" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="55%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#4C1D95" />
            </linearGradient>
            <linearGradient id="cap-bot" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#090E21" />
            </linearGradient>
          </defs>
          {/* Interior glowing cavity visible once opened */}
          <ellipse
            cx="60"
            cy="58"
            rx="34"
            ry="11"
            fill={isOpen ? accent : '#0F172A'}
            opacity={isOpen ? 0.92 : 0.4}
          />
          {/* Bottom capsule half */}
          <path
            d="M22 58 A38 38 0 0 0 98 58 L98 62 C98 86 80 100 60 100 C40 100 22 86 22 62 Z"
            fill="url(#cap-bot)"
            stroke="#67E8F9"
            strokeWidth="2.5"
          />
          <rect x="20" y="55" width="80" height="7" rx="3.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
          <circle cx="60" cy="58.5" r="7.5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2" />
          {/* Top dome lid */}
          <g className="chest-lid-group">
            <path
              d="M22 56 C22 31 39 16 60 16 C81 16 98 31 98 56 Z"
              fill="url(#cap-top)"
              stroke="#FBCFE8"
              strokeWidth="2.5"
            />
            <path
              d="M35 30 C44 22 56 21 67 24"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <text
              x="60"
              y="44"
              textAnchor="middle"
              fill="#FEF08A"
              fontSize="19"
              fontWeight="900"
            >
              ?
            </text>
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div className={`chest-box-wrap ${isOpen ? 'open' : 'shaking'}`}>
      {isOpen && <div className="chest-interior-beam" aria-hidden="true" />}
      <svg
        className={`chest-box-svg ${isOpen ? 'open' : 'shaking'}`}
        viewBox="0 0 120 110"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="chest-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0C4A6E" />
          </linearGradient>
          <linearGradient id="chest-lid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
        </defs>
        {/* Glowing chest interior cavity when open */}
        <ellipse
          cx="60"
          cy="56"
          rx="36"
          ry="10"
          fill={isOpen ? '#FEF08A' : '#082F49'}
          opacity={isOpen ? 0.95 : 0.45}
        />
        {/* Chest base */}
        <rect
          x="20"
          y="54"
          width="80"
          height="42"
          rx="9"
          fill="url(#chest-body)"
          stroke="#67E8F9"
          strokeWidth="2.5"
        />
        {/* Vertical trim bands */}
        <rect x="33" y="54" width="8" height="42" fill="#FACC15" opacity="0.85" />
        <rect x="79" y="54" width="8" height="42" fill="#FACC15" opacity="0.85" />
        {/* Chest lid */}
        <g className="chest-lid-group">
          <path
            d="M18 54 L23 30 C25 23 32 20 40 20 L80 20 C88 20 95 23 97 30 L102 54 Z"
            fill="url(#chest-lid)"
            stroke="#BAE6FD"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="33" y="20" width="8" height="34" fill="#FACC15" opacity="0.9" />
          <rect x="79" y="20" width="8" height="34" fill="#FACC15" opacity="0.9" />
          <rect x="52" y="43" width="16" height="16" rx="4" fill="#FACC15" stroke="#FEF9C3" strokeWidth="2" />
          <circle cx="60" cy="51" r="2.6" fill="#78350F" />
        </g>
      </svg>
    </div>
  );
};

export interface ChestOpeningModalProps {
  modalKey: string;
  variant: 'chest' | 'capsule';
  boxTitle: string;
  items: ChestRevealItem[];
  ctaLabel?: string;
  backdropTestId?: string;
  cardTestId?: string;
  closeBtnTestId?: string;
  onRevealItem?: (kind: LootSoundKind) => void;
  onClose: () => void;
}

export const ChestOpeningModal: React.FC<ChestOpeningModalProps> = ({
  modalKey,
  variant,
  boxTitle,
  items,
  ctaLabel = 'SUPER !',
  backdropTestId = 'chest-reward-backdrop',
  cardTestId = 'chest-reward-modal',
  closeBtnTestId = 'close-chest-reward',
  onRevealItem,
  onClose,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [revealedIndex, setRevealedIndex] = useState(0);
  const [inspectIndex, setInspectIndex] = useState(0);
  const onRevealRef = useRef(onRevealItem);
  onRevealRef.current = onRevealItem;

  // Reset sequence whenever a brand-new modalKey is presented
  useEffect(() => {
    setIsOpen(false);
    setRevealedIndex(0);
    setInspectIndex(0);
  }, [modalKey]);

  // Phase 1: shake chest/capsule, then pop lid open automatically
  useEffect(() => {
    if (isOpen) return;
    const t = window.setTimeout(() => {
      setIsOpen(true);
      setRevealedIndex(0);
      setInspectIndex(0);
    }, 620);
    return () => window.clearTimeout(t);
  }, [isOpen, modalKey]);

  // Play item pop sound whenever chest opens on item 0 or steps to next item
  useEffect(() => {
    if (!isOpen) return;
    const item = items[revealedIndex];
    if (item) {
      onRevealRef.current?.(item.soundKind);
    }
  }, [isOpen, revealedIndex, items]);

  // Phase 2: auto-reveal remaining items inside the chest one by one every 1.25s
  useEffect(() => {
    if (!isOpen) return;
    if (revealedIndex >= items.length - 1) return;
    const t = window.setTimeout(() => {
      const next = revealedIndex + 1;
      setRevealedIndex(next);
      setInspectIndex(next);
    }, 1250);
    return () => window.clearTimeout(t);
  }, [isOpen, revealedIndex, items.length]);

  const allRevealed = isOpen && revealedIndex >= items.length - 1;
  const activeItem = items[inspectIndex] ?? items[0];
  const stageAccent = isOpen && activeItem ? activeItem.accent : variant === 'capsule' ? '#f472b6' : '#38bdf8';

  const handleAdvanceOrClose = () => {
    if (!isOpen) {
      setIsOpen(true);
      setRevealedIndex(0);
      setInspectIndex(0);
      return;
    }
    if (revealedIndex < items.length - 1) {
      const next = revealedIndex + 1;
      setRevealedIndex(next);
      setInspectIndex(next);
      return;
    }
    onClose();
  };

  return (
    <div
      className="purchase-showcase-backdrop interactive"
      onClick={allRevealed ? onClose : handleAdvanceOrClose}
      role="dialog"
      aria-modal="true"
      aria-label={isOpen && activeItem ? activeItem.title : boxTitle}
      data-testid={backdropTestId}
    >
      <div
        key={modalKey}
        className="purchase-showcase-card chest-cinematic-card"
        style={{ '--showcase-accent': stageAccent } as React.CSSProperties}
        onClick={(e) => {
          e.stopPropagation();
          if (!allRevealed) {
            handleAdvanceOrClose();
          }
        }}
        data-testid={cardTestId}
      >
        <div className="purchase-showcase-kicker-row">
          <span className="purchase-showcase-kicker">
            {!isOpen ? boxTitle.toUpperCase() : activeItem.kicker}
          </span>
          {isOpen && items.length > 1 && (
            <span className="chest-step-pill tabular">
              {revealedIndex + 1} / {items.length}
            </span>
          )}
          {isOpen && activeItem.rarityLabel && (
            <span
              className="purchase-showcase-rarity"
              style={{ borderColor: stageAccent, color: stageAccent }}
            >
              {activeItem.rarityLabel}
            </span>
          )}
        </div>

        {/* Cinematic Stage: Spotlight Loot Pop-Out above Open Chest/Capsule */}
        <div className="chest-cinematic-stage">
          <div className="chest-spotlight-zone">
            {isOpen && activeItem ? (
              <div key={`${activeItem.id}-${inspectIndex}`} className="chest-loot-pop">
                <div className="purchase-showcase-rays" aria-hidden="true" />
                <div className="purchase-showcase-halo" aria-hidden="true" />
                {SPARKLES.map((sp) => (
                  <span
                    key={sp.id}
                    className="purchase-showcase-sparkle"
                    aria-hidden="true"
                    style={
                      {
                        '--dx': sp.dx,
                        '--dy': sp.dy,
                        '--delay': sp.delay,
                        width: `${sp.size}px`,
                        height: `${sp.size}px`,
                      } as React.CSSProperties
                    }
                  />
                ))}
                <div className="purchase-showcase-pedestal chest-loot-pedestal">
                  {activeItem.thumbUrl ? (
                    <img
                      src={activeItem.thumbUrl}
                      alt={activeItem.title}
                      className="purchase-showcase-thumb"
                    />
                  ) : (
                    activeItem.visual
                  )}
                </div>
              </div>
            ) : (
              <div className="chest-anticipation-badge">
                <span>OUVERTURE EN COURS…</span>
              </div>
            )}
          </div>

          <AnimatedChestBox variant={variant} isOpen={isOpen} accent={stageAccent} />
        </div>

        {isOpen && activeItem ? (
          <div key={`copy-${activeItem.id}-${inspectIndex}`} className="purchase-showcase-copy">
            <h2 className="purchase-showcase-title">{activeItem.title}</h2>
            <p className="purchase-showcase-sub">{activeItem.subtitle}</p>
          </div>
        ) : (
          <div className="purchase-showcase-copy">
            <h2 className="purchase-showcase-title">{boxTitle}</h2>
            <p className="purchase-showcase-sub">
              {items.length > 1
                ? `${items.length} récompenses prêtes à sortir…`
                : 'Découverte de votre récompense…'}
            </p>
          </div>
        )}

        {isOpen && activeItem?.autoEquipped && (
          <div className="purchase-showcase-equipped" data-testid="purchase-equipped-badge">
            <span>ÉQUIPÉ AUTOMATIQUEMENT ✓</span>
          </div>
        )}

        {isOpen && activeItem?.badges && activeItem.badges.length > 0 && (
          <div className="purchase-showcase-perks">
            {activeItem.badges.map((b) => (
              <div key={b.label} className={`purchase-showcase-perk ${b.tone ?? 'passive'}`}>
                {b.tone === 'passive' ? <ShieldIcon size={14} /> : <BoltIcon size={14} />}
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Interior Contents Tray: reveals items 1 by 1 from '?' to lit */}
        {items.length > 1 && (
          <div className="chest-tray-row" aria-label="Contenu du coffre">
            {items.map((slot, idx) => {
              const revealed = isOpen && idx <= revealedIndex;
              const isFocused = isOpen && idx === inspectIndex;
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={!revealed}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (revealed) setInspectIndex(idx);
                  }}
                  className={`chest-tray-slot tabular ${revealed ? 'revealed' : 'pending'} ${
                    isFocused ? 'active' : ''
                  }`}
                  style={{ '--slot-accent': slot.accent } as React.CSSProperties}
                >
                  {revealed ? (
                    <>
                      {slot.miniIcon}
                      <span>{slot.shortLabel}</span>
                    </>
                  ) : (
                    <span className="chest-tray-mystery">?</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className="purchase-showcase-cta"
          onClick={(e) => {
            e.stopPropagation();
            handleAdvanceOrClose();
          }}
          data-testid={closeBtnTestId}
        >
          <span>
            {!isOpen
              ? 'OUVRIR !'
              : !allRevealed
                ? `SUIVANT (${revealedIndex + 1}/${items.length}) ▸`
                : ctaLabel}
          </span>
        </button>
      </div>
    </div>
  );
};

interface PurchaseShowcaseModalProps {
  event: PurchaseEvent;
  profile: PlayerProfile;
  onRevealItem?: (kind: LootSoundKind) => void;
  onClose: () => void;
}

export const PurchaseShowcaseModal: React.FC<PurchaseShowcaseModalProps> = ({
  event,
  profile,
  onRevealItem,
  onClose,
}) => {
  const [, setThumbTick] = useState(0);

  useEffect(() => {
    return subscribeThumbnails(() => setThumbTick((t) => t + 1));
  }, []);

  // Shop chests use the same item-by-item chest opening cinematic!
  if (event.kind === 'chest') {
    const isSakura = event.itemId === 'sakura_chest';
    const shopItem = SHOP_ITEMS.find((i) => i.id === event.itemId);
    const chestItems: ChestRevealItem[] = isSakura
      ? [
          {
            id: 'sakura-coins',
            soundKind: 'coins',
            kicker: 'GRAND COFFRE SAKURA',
            rarityLabel: 'TRÉSOR',
            title: '+800 Pièces',
            subtitle: 'Or du temple ajouté à votre bourse !',
            shortLabel: '+800',
            accent: '#facc15',
            visual: <CoinIcon size={58} />,
            miniIcon: <CoinIcon size={14} />,
          },
          {
            id: 'sakura-gems',
            soundKind: 'gems',
            kicker: 'GRAND COFFRE SAKURA',
            rarityLabel: 'ÉPIQUE',
            title: '+30 Gemmes',
            subtitle: 'Cristaux néon pour débloquer des Héros & Shibas !',
            shortLabel: '+30',
            accent: '#c084fc',
            visual: <GemIcon size={58} />,
            miniIcon: <GemIcon size={14} />,
          },
          {
            id: 'sakura-magnet',
            soundKind: 'boost',
            kicker: 'GRAND COFFRE SAKURA',
            rarityLabel: 'BOOST',
            title: '+1 Aimant Neko',
            subtitle: 'Attire automatiquement les pièces pendant 12s.',
            shortLabel: 'x1 Aimant',
            accent: '#38bdf8',
            visual: <MagnetIcon size={56} />,
            miniIcon: <MagnetIcon size={14} />,
          },
          {
            id: 'sakura-shield',
            soundKind: 'boost',
            kicker: 'GRAND COFFRE SAKURA',
            rarityLabel: 'MÉGA',
            title: '+1 Bouclier Dojo',
            subtitle: 'Absorbe un choc fatal pendant votre course.',
            shortLabel: 'x1 Bouclier',
            accent: '#4ade80',
            visual: <ShieldIcon size={56} />,
            miniIcon: <ShieldIcon size={14} />,
          },
        ]
      : [
          {
            id: 'shinobi-coins',
            soundKind: 'coins',
            kicker: 'COFFRE SHINOBI',
            rarityLabel: 'TRÉSOR',
            title: '+350 Pièces',
            subtitle: 'Or ajouté directement à votre réserve.',
            shortLabel: '+350',
            accent: '#facc15',
            visual: <CoinIcon size={58} />,
            miniIcon: <CoinIcon size={14} />,
          },
          {
            id: 'shinobi-magnet',
            soundKind: 'boost',
            kicker: 'COFFRE SHINOBI',
            rarityLabel: 'BOOST',
            title: '+1 Aimant Neko',
            subtitle: 'Attire automatiquement les pièces pendant 12s.',
            shortLabel: 'x1 Aimant',
            accent: '#38bdf8',
            visual: <MagnetIcon size={56} />,
            miniIcon: <MagnetIcon size={14} />,
          },
          {
            id: 'shinobi-shield',
            soundKind: 'boost',
            kicker: 'COFFRE SHINOBI',
            rarityLabel: 'BOOST',
            title: '+1 Bouclier Dojo',
            subtitle: 'Absorbe un choc fatal pendant votre course.',
            shortLabel: 'x1 Bouclier',
            accent: '#4ade80',
            visual: <ShieldIcon size={56} />,
            miniIcon: <ShieldIcon size={14} />,
          },
        ];

    return (
      <ChestOpeningModal
        modalKey={`shop-chest-${event.itemId}-${event.timestamp}`}
        variant="chest"
        boxTitle={shopItem?.name ?? (isSakura ? 'Grand Coffre Sakura' : 'Coffre Shinobi')}
        items={chestItems}
        ctaLabel="CONTINUER !"
        backdropTestId="purchase-showcase-modal"
        cardTestId="chest-reward-modal"
        closeBtnTestId="close-purchase-showcase"
        onRevealItem={onRevealItem}
        onClose={onClose}
      />
    );
  }

  let kicker = 'ACHAT CONFIRMÉ';
  let title = '';
  let subtitle = '';
  let rarityLabel: string | null = null;
  let accent = '#facc15';
  let thumbUrl: string | undefined;
  let visualFallback: React.ReactNode = null;
  let autoEquipped = false;
  let badges: ShowcaseBadge[] = [];
  let upgradeProgress: ShowcaseUpgradeProgress | null = null;
  let stockLabel: string | null = null;

  if (event.kind === 'hero') {
    const hero = getHeroById(event.itemId);
    kicker = 'NOUVEAU HÉROS DÉBLOQUÉ';
    title = hero.name;
    subtitle = `${hero.title} · ${hero.category}`;
    rarityLabel = hero.rarity;
    accent = hero.uiAccent;
    thumbUrl = getCachedThumbnail(`hero:${hero.id}`);
    visualFallback = (
      <span className="purchase-showcase-kanji" style={{ color: accent }}>
        {hero.kanji}
      </span>
    );
    autoEquipped = true;
    badges = [
      { label: hero.power.passiveLabel, tone: 'passive' },
      { label: `${hero.power.activeName} : ${hero.power.activeDescription}`, tone: 'active' },
    ];
  } else if (event.kind === 'companion') {
    const comp = getCompanionById(event.itemId);
    kicker = 'NOUVEAU SHIBA DÉBLOQUÉ';
    title = comp.name;
    subtitle = comp.title;
    rarityLabel = comp.rarity;
    accent = comp.uiAccent;
    thumbUrl = getCachedThumbnail(`comp:${comp.id}`);
    visualFallback = (
      <span className="purchase-showcase-kanji" style={{ color: accent }}>
        犬
      </span>
    );
    autoEquipped = true;
    badges = [
      { label: comp.power.passiveLabel, tone: 'passive' },
      { label: `${comp.power.activeName} : ${comp.power.activeDescription}`, tone: 'active' },
    ];
  } else if (event.kind === 'upgrade') {
    const upg = UPGRADE_CATALOG.find((u) => u.id === event.itemId) ?? UPGRADE_CATALOG[0];
    const level = upg.getLevel(profile);
    kicker = 'AMÉLIORATION PERMANENTE';
    title = upg.name;
    subtitle = upg.description;
    rarityLabel = `NIV. ${level} / ${upg.maxLevel}`;
    accent = upg.accent;
    upgradeProgress = {
      level,
      max: upg.maxLevel,
      stat: upg.getEffectSummary(level),
    };
    visualFallback =
      upg.id === 'upgrade_magnet' ? (
        <MagnetIcon size={52} />
      ) : upg.id === 'upgrade_power' ? (
        <PawIcon size={52} />
      ) : upg.id === 'upgrade_shield' ? (
        <ShieldIcon size={52} />
      ) : (
        <BoltIcon size={52} />
      );
  } else {
    const shopItem = SHOP_ITEMS.find((i) => i.id === event.itemId);
    kicker = 'OBJET AJOUTÉ À L’INVENTAIRE';
    title = shopItem?.name ?? 'Bonus Shinobi';
    subtitle = shopItem?.subtitle ?? 'Prêt à être activé avant votre prochaine course.';
    accent = shopItem?.accent ?? '#38bdf8';
    const stock =
      event.itemId === 'magnet'
        ? profile.inventoryMagnets
        : event.itemId === 'shield'
          ? profile.inventoryShields
          : event.itemId === 'multiplier_x5'
            ? profile.inventoryMultipliers
            : event.itemId === 'headstart'
              ? profile.inventoryHeadStarts
              : null;
    if (stock !== null) {
      stockLabel = `Stock actuel : x${stock}`;
    }
    visualFallback =
      event.itemId === 'magnet' ? (
        <MagnetIcon size={54} />
      ) : event.itemId === 'shield' ? (
        <ShieldIcon size={54} />
      ) : event.itemId === 'multiplier_x5' ? (
        <span className="purchase-showcase-glyph" style={{ color: '#facc15' }}>
          x5
        </span>
      ) : (
        <span className="purchase-showcase-glyph" style={{ color: '#fb923c' }}>
          ⚡
        </span>
      );
  }

  return (
    <ShowcaseDialog
      modalKey={`${event.kind}-${event.itemId}-${event.timestamp}`}
      kicker={kicker}
      rarityLabel={rarityLabel}
      accent={accent}
      title={title}
      subtitle={subtitle}
      thumbUrl={thumbUrl}
      visualFallback={visualFallback}
      autoEquipped={autoEquipped}
      stockLabel={stockLabel}
      upgradeProgress={upgradeProgress}
      badges={badges}
      onClose={onClose}
    />
  );
};

interface MysteryBoxModalProps {
  result: GachaDrawResult;
  onRevealItem?: (kind: LootSoundKind) => void;
  onClose: () => void;
}

export const MysteryBoxModal: React.FC<MysteryBoxModalProps> = ({
  result,
  onRevealItem,
  onClose,
}) => {
  const [, setThumbTick] = useState(0);

  useEffect(() => {
    return subscribeThumbnails(() => setThumbTick((t) => t + 1));
  }, []);

  const revealItems: ChestRevealItem[] = [];
  const rarity = result.rarity.toUpperCase();

  if (result.unlockedType === 'hero' && result.unlockedId) {
    const hero = HERO_CATALOG.find((h) => h.id === result.unlockedId);
    const accent = hero?.uiAccent ?? '#ef4444';
    revealItems.push({
      id: `unlock-hero-${result.unlockedId}`,
      soundKind: 'unlock',
      kicker: 'CAPSULE MYSTÈRE · HÉROS !',
      rarityLabel: rarity,
      title: hero?.name ?? result.title,
      subtitle: hero ? `${hero.title} · ${hero.category}` : result.description,
      shortLabel: hero?.name ?? 'Héros',
      accent,
      thumbUrl: hero ? getCachedThumbnail(`hero:${hero.id}`) : undefined,
      visual: (
        <span className="purchase-showcase-kanji" style={{ color: accent }}>
          {hero?.kanji ?? '忍'}
        </span>
      ),
      miniIcon: <BoltIcon size={14} />,
      autoEquipped: true,
      badges: hero
        ? [
            { label: hero.power.passiveLabel, tone: 'passive' },
            { label: `${hero.power.activeName} : ${hero.power.activeDescription}`, tone: 'active' },
          ]
        : [],
    });
  } else if (result.unlockedType === 'companion' && result.unlockedId) {
    const comp = COMPANION_CATALOG.find((c) => c.id === result.unlockedId);
    const accent = comp?.uiAccent ?? '#f472b6';
    revealItems.push({
      id: `unlock-comp-${result.unlockedId}`,
      soundKind: 'unlock',
      kicker: 'CAPSULE MYSTÈRE · SHIBA !',
      rarityLabel: rarity,
      title: comp?.name ?? result.title,
      subtitle: comp?.title ?? result.description,
      shortLabel: comp?.name ?? 'Shiba',
      accent,
      thumbUrl: comp ? getCachedThumbnail(`comp:${comp.id}`) : undefined,
      visual: (
        <span className="purchase-showcase-kanji" style={{ color: accent }}>
          犬
        </span>
      ),
      miniIcon: <SakuraIcon size={14} />,
      autoEquipped: true,
      badges: comp
        ? [
            { label: comp.power.passiveLabel, tone: 'passive' },
            { label: `${comp.power.activeName} : ${comp.power.activeDescription}`, tone: 'active' },
          ]
        : [],
    });
  } else if (result.rewardId === 'boost_pack') {
    revealItems.push(
      {
        id: 'gacha-magnet',
        soundKind: 'boost',
        kicker: 'CAPSULE MYSTÈRE',
        rarityLabel: rarity,
        title: '+1 Aimant Neko',
        subtitle: 'Attire automatiquement les pièces pendant 12s.',
        shortLabel: 'x1 Aimant',
        accent: '#38bdf8',
        visual: <MagnetIcon size={56} />,
        miniIcon: <MagnetIcon size={14} />,
      },
      {
        id: 'gacha-shield',
        soundKind: 'boost',
        kicker: 'CAPSULE MYSTÈRE',
        rarityLabel: rarity,
        title: '+1 Bouclier Dojo',
        subtitle: 'Vous protège contre un impact fatal.',
        shortLabel: 'x1 Bouclier',
        accent: '#4ade80',
        visual: <ShieldIcon size={56} />,
        miniIcon: <ShieldIcon size={14} />,
      },
      {
        id: 'gacha-headstart',
        soundKind: 'boost',
        kicker: 'CAPSULE MYSTÈRE',
        rarityLabel: rarity,
        title: '+1 Turbo Départ',
        subtitle: 'Sprint invincible sur les 120 premiers mètres.',
        shortLabel: 'x1 Turbo',
        accent: '#fb923c',
        visual: (
          <span className="purchase-showcase-glyph" style={{ color: '#fb923c' }}>
            ⚡
          </span>
        ),
        miniIcon: <BoltIcon size={14} />,
      },
    );
  } else if (result.rewardId === 'mult_x5_pack') {
    revealItems.push({
      id: 'gacha-mult-x5',
      soundKind: 'boost',
      kicker: 'CAPSULE MYSTÈRE',
      rarityLabel: rarity,
      title: '+1 Multiplicateur x5',
      subtitle: 'Multiplie votre score par 5 pendant 15 minutes !',
      shortLabel: 'Boost x5',
      accent: '#facc15',
      visual: (
        <span className="purchase-showcase-glyph" style={{ color: '#facc15' }}>
          x5
        </span>
      ),
      miniIcon: <BoltIcon size={14} />,
    });
  }

  if (result.sakuraAdded > 0) {
    revealItems.push({
      id: 'gacha-sakura',
      soundKind: 'gems',
      kicker: 'CAPSULE MYSTÈRE',
      rarityLabel: rarity,
      title: `+${result.sakuraAdded} Jetons Sakura`,
      subtitle: 'Pétales ajoutés à votre événement Sakura Rush !',
      shortLabel: `+${result.sakuraAdded} Sakura`,
      accent: '#ec4899',
      visual: <SakuraIcon size={58} />,
      miniIcon: <SakuraIcon size={14} />,
    });
  }

  if (result.gemsAdded > 0) {
    revealItems.push({
      id: 'gacha-gems',
      soundKind: 'gems',
      kicker: 'CAPSULE MYSTÈRE',
      rarityLabel: rarity,
      title: `+${result.gemsAdded} Gemmes`,
      subtitle: result.description,
      shortLabel: `+${result.gemsAdded} Gemmes`,
      accent: '#a855f7',
      visual: <GemIcon size={58} />,
      miniIcon: <GemIcon size={14} />,
    });
  }

  if (result.coinsAdded > 0) {
    revealItems.push({
      id: 'gacha-coins',
      soundKind: 'coins',
      kicker: 'CAPSULE MYSTÈRE',
      rarityLabel: rarity,
      title: `+${result.coinsAdded.toLocaleString('fr-FR')} Pièces`,
      subtitle: 'Pièces ajoutées directement à votre compte !',
      shortLabel: `+${result.coinsAdded.toLocaleString('fr-FR')}`,
      accent: '#f59e0b',
      visual: <CoinIcon size={58} />,
      miniIcon: <CoinIcon size={14} />,
    });
  }

  if (revealItems.length === 0) {
    revealItems.push({
      id: 'gacha-fallback',
      soundKind: 'boost',
      kicker: 'CAPSULE MYSTÈRE',
      rarityLabel: rarity,
      title: result.title,
      subtitle: result.description,
      shortLabel: result.title,
      accent: '#f472b6',
      visual: <ChestIcon size={64} />,
      miniIcon: <ChestIcon size={14} />,
    });
  }

  return (
    <ChestOpeningModal
      modalKey={`gacha-${result.rewardId}-${result.unlockedId}-${result.coinsAdded}-${result.gemsAdded}`}
      variant="capsule"
      boxTitle="CAPSULE MYSTÈRE SHINOBI"
      items={revealItems}
      ctaLabel="SUPER !"
      backdropTestId="mystery-box-modal"
      cardTestId="capsule-result-card"
      closeBtnTestId="close-mystery-box"
      onRevealItem={onRevealItem}
      onClose={onClose}
    />
  );
};
