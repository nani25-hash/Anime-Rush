import React, { useEffect, useState } from 'react';
import {
  CAR_CATALOG,
  COMPANION_CATALOG,
  HERO_CATALOG,
  SHOP_ITEMS,
  UPGRADE_CATALOG,
  getCarById,
  getCompanionById,
  getHeroById,
} from '../config/catalog';
import { getCachedThumbnail, subscribeThumbnails } from '../game/thumbnailStore';
import { GachaDrawResult, PlayerProfile, PurchaseEvent } from '../types/game';
import {
  BoltIcon,
  CarIcon,
  ChestIcon,
  CoinIcon,
  GemIcon,
  MagnetIcon,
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

interface PurchaseShowcaseModalProps {
  event: PurchaseEvent;
  profile: PlayerProfile;
  onClose: () => void;
}

export const PurchaseShowcaseModal: React.FC<PurchaseShowcaseModalProps> = ({
  event,
  profile,
  onClose,
}) => {
  const [, setThumbTick] = useState(0);

  useEffect(() => {
    return subscribeThumbnails(() => setThumbTick((t) => t + 1));
  }, []);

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
  let lootChips: ShowcaseLootChip[] | null = null;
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
  } else if (event.kind === 'car') {
    const car = getCarById(event.itemId);
    kicker = 'NOUVEAU BOLIDE DÉBLOQUÉ';
    title = car.name;
    subtitle = car.subtitle;
    rarityLabel = car.rarity;
    accent = car.uiAccent;
    thumbUrl = getCachedThumbnail(`car:${car.id}`);
    visualFallback = <CarIcon size={58} />;
    autoEquipped = true;
    badges = [
      { label: car.perkLabel, tone: 'gold' },
      { label: car.description, tone: 'active' },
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
      ) : upg.id === 'upgrade_car' ? (
        <CarIcon size={54} />
      ) : upg.id === 'upgrade_shield' ? (
        <ShieldIcon size={52} />
      ) : (
        <BoltIcon size={52} />
      );
  } else if (event.kind === 'chest') {
    const shopItem = SHOP_ITEMS.find((i) => i.id === event.itemId);
    const isSakura = event.itemId === 'sakura_chest';
    kicker = 'COFFRE OUVERT !';
    title = shopItem?.name ?? (isSakura ? 'Grand Coffre Sakura' : 'Coffre Shinobi');
    subtitle = shopItem?.subtitle ?? 'Récompenses ajoutées à votre compte !';
    rarityLabel = isSakura ? 'MÉGA' : 'TRÉSOR';
    accent = shopItem?.accent ?? (isSakura ? '#ec4899' : '#38bdf8');
    visualFallback = <ChestIcon size={64} />;
    lootChips = isSakura
      ? [
          { label: '+800 Pièces', color: '#facc15', iconKind: 'coins' },
          { label: '+30 Gemmes', color: '#c084fc', iconKind: 'gems' },
          { label: '+1 Aimant & +1 Bouclier', color: '#4ade80' },
        ]
      : [
          { label: '+350 Pièces', color: '#facc15', iconKind: 'coins' },
          { label: '+1 Aimant Neko', color: '#38bdf8' },
          { label: '+1 Bouclier Dojo', color: '#4ade80' },
        ];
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
      lootChips={lootChips}
      badges={badges}
      onClose={onClose}
    />
  );
};

interface MysteryBoxModalProps {
  result: GachaDrawResult;
  onClose: () => void;
}

export const MysteryBoxModal: React.FC<MysteryBoxModalProps> = ({ result, onClose }) => {
  const [, setThumbTick] = useState(0);

  useEffect(() => {
    return subscribeThumbnails(() => setThumbTick((t) => t + 1));
  }, []);

  let kicker = 'BOÎTE MYSTÈRE OUVERTE !';
  let title = result.title;
  let subtitle = result.description;
  let accent = '#f472b6';
  let thumbUrl: string | undefined;
  let visualFallback: React.ReactNode = <ChestIcon size={64} />;
  let autoEquipped = false;
  let badges: ShowcaseBadge[] = [];
  const lootChips: ShowcaseLootChip[] = [];

  if (result.unlockedType === 'hero' && result.unlockedId) {
    const hero = HERO_CATALOG.find((h) => h.id === result.unlockedId);
    kicker = 'BOÎTE MYSTÈRE · HÉROS !';
    autoEquipped = true;
    if (hero) {
      title = hero.name;
      subtitle = `${hero.title} · ${hero.category}`;
      accent = hero.uiAccent;
      thumbUrl = getCachedThumbnail(`hero:${hero.id}`);
      visualFallback = (
        <span className="purchase-showcase-kanji" style={{ color: accent }}>
          {hero.kanji}
        </span>
      );
      badges = [
        { label: hero.power.passiveLabel, tone: 'passive' },
        { label: `${hero.power.activeName} : ${hero.power.activeDescription}`, tone: 'active' },
      ];
    } else {
      accent = '#ef4444';
      visualFallback = (
        <span className="purchase-showcase-kanji" style={{ color: accent }}>
          忍
        </span>
      );
    }
  } else if (result.unlockedType === 'car' && result.unlockedId) {
    const car = CAR_CATALOG.find((c) => c.id === result.unlockedId);
    kicker = 'BOÎTE MYSTÈRE · BOLIDE !';
    autoEquipped = true;
    if (car) {
      title = car.name;
      subtitle = car.subtitle;
      accent = car.uiAccent;
      thumbUrl = getCachedThumbnail(`car:${car.id}`);
      badges = [
        { label: car.perkLabel, tone: 'gold' },
        { label: car.description, tone: 'active' },
      ];
    } else {
      accent = '#38bdf8';
    }
    visualFallback = <CarIcon size={58} />;
  } else if (result.unlockedType === 'companion' && result.unlockedId) {
    const comp = COMPANION_CATALOG.find((c) => c.id === result.unlockedId);
    kicker = 'BOÎTE MYSTÈRE · SHIBA !';
    autoEquipped = true;
    if (comp) {
      title = comp.name;
      subtitle = comp.title;
      accent = comp.uiAccent;
      thumbUrl = getCachedThumbnail(`comp:${comp.id}`);
      badges = [
        { label: comp.power.passiveLabel, tone: 'passive' },
        { label: `${comp.power.activeName} : ${comp.power.activeDescription}`, tone: 'active' },
      ];
    } else {
      accent = '#f472b6';
    }
    visualFallback = (
      <span className="purchase-showcase-kanji" style={{ color: accent }}>
        犬
      </span>
    );
  } else {
    if (result.rewardId === 'boost_pack') {
      accent = '#38bdf8';
      visualFallback = <MagnetIcon size={54} />;
      lootChips.push(
        { label: '+1 Aimant Neko', color: '#38bdf8' },
        { label: '+1 Bouclier Dojo', color: '#4ade80' },
        { label: '+1 Turbo Départ', color: '#fb923c' },
      );
    } else if (result.rewardId === 'mult_x5_pack') {
      accent = '#facc15';
      visualFallback = (
        <span className="purchase-showcase-glyph" style={{ color: '#facc15' }}>
          x5
        </span>
      );
      lootChips.push({ label: '+1 Multiplicateur x5', color: '#facc15' });
    } else if (result.rewardId === 'coins_jackpot') {
      accent = '#f59e0b';
      visualFallback = <CoinIcon size={58} />;
    } else if (result.rewardId === 'gems_crate') {
      accent = '#a855f7';
      visualFallback = <GemIcon size={58} />;
    } else if (result.rewardId === 'sakura_bless') {
      accent = '#ec4899';
      visualFallback = <SakuraIcon size={58} />;
    } else {
      accent = result.rarity === 'Légendaire' ? '#ef4444' : '#facc15';
      visualFallback = <ChestIcon size={64} />;
    }

    if (result.coinsAdded > 0) {
      lootChips.push({
        label: `+${result.coinsAdded.toLocaleString('fr-FR')} Pièces`,
        color: '#facc15',
        iconKind: 'coins',
      });
    }
    if (result.gemsAdded > 0) {
      lootChips.push({
        label: `+${result.gemsAdded} Gemmes`,
        color: '#c084fc',
        iconKind: 'gems',
      });
    }
    if (result.sakuraAdded > 0) {
      lootChips.push({
        label: `+${result.sakuraAdded} Sakura`,
        color: '#f472b6',
        iconKind: 'sakura',
      });
    }
  }

  return (
    <ShowcaseDialog
      modalKey={`gacha-${result.rewardId}-${result.unlockedId}-${result.title}`}
      kicker={kicker}
      rarityLabel={result.rarity.toUpperCase()}
      accent={accent}
      title={title}
      subtitle={subtitle}
      thumbUrl={thumbUrl}
      visualFallback={visualFallback}
      autoEquipped={autoEquipped}
      lootChips={lootChips}
      badges={badges}
      ctaLabel="SUPER !"
      backdropTestId="mystery-box-modal"
      cardTestId="capsule-result-card"
      closeBtnTestId="close-mystery-box"
      onClose={onClose}
    />
  );
};
