package com.example.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(
  entities = [
    LocalProfileEntity::class,
    LocalInboxEntity::class,
    LocalFriendEntity::class,
    LocalFriendRequestEntity::class,
  ],
  version = 6,
  exportSchema = false,
)
abstract class AnimeRushDatabase : RoomDatabase() {
  abstract fun localGameDao(): LocalGameDao

  companion object {
    @Volatile private var instance: AnimeRushDatabase? = null

    val MIGRATION_1_2 =
      object : Migration(1, 2) {
        override fun migrate(db: SupportSQLiteDatabase) {
          db.execSQL(
            "ALTER TABLE local_profile ADD COLUMN equippedCarId TEXT NOT NULL DEFAULT 'yellow_cab_gt'"
          )
          db.execSQL(
            "ALTER TABLE local_profile ADD COLUMN unlockedCarIdsJson TEXT NOT NULL DEFAULT '[\"yellow_cab_gt\"]'"
          )
        }
      }

    val MIGRATION_2_3 =
      object : Migration(2, 3) {
        override fun migrate(db: SupportSQLiteDatabase) {
          db.execSQL("ALTER TABLE local_profile ADD COLUMN upgradeMagnetLevel INTEGER NOT NULL DEFAULT 1")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN upgradeCarLevel INTEGER NOT NULL DEFAULT 1")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN upgradeShieldLevel INTEGER NOT NULL DEFAULT 1")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN upgradeScoreLevel INTEGER NOT NULL DEFAULT 1")
        }
      }

    val MIGRATION_3_4 =
      object : Migration(3, 4) {
        override fun migrate(db: SupportSQLiteDatabase) {
          db.execSQL("ALTER TABLE local_profile ADD COLUMN dailyNearMisses INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN dailyNearMissesClaimed INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN dailyShibaUses INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN dailyShibaUsesClaimed INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN weeklyCarDistance INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN weeklyCarDistanceClaimed INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN weeklyTrainJumps INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN weeklyTrainJumpsClaimed INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN rushLettersMask INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN rushResetKey TEXT NOT NULL DEFAULT ''")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN rushWordsCompleted INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN loginStreakDay INTEGER NOT NULL DEFAULT 0")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN loginLastClaimKey TEXT NOT NULL DEFAULT ''")
          db.execSQL("ALTER TABLE local_profile ADD COLUMN gachaDraws INTEGER NOT NULL DEFAULT 0")
        }
      }

    val MIGRATION_4_5 =
        object : Migration(4, 5) {
          override fun migrate(db: SupportSQLiteDatabase) {
            db.execSQL(
              """
              CREATE TABLE IF NOT EXISTS `local_friends` (
                `id` TEXT NOT NULL,
                `friendUid` TEXT NOT NULL,
                `displayName` TEXT NOT NULL,
                `level` INTEGER NOT NULL,
                `bestScore` INTEGER NOT NULL,
                `equippedHeroId` TEXT NOT NULL,
                `requestId` TEXT NOT NULL,
                `createdAtMs` INTEGER NOT NULL,
                PRIMARY KEY(`id`)
              )
              """.trimIndent()
            )
            db.execSQL(
              """
              CREATE TABLE IF NOT EXISTS `local_friend_requests` (
                `id` TEXT NOT NULL,
                `fromUid` TEXT NOT NULL,
                `fromDisplayName` TEXT NOT NULL,
                `fromLevel` INTEGER NOT NULL,
                `toUid` TEXT NOT NULL,
                `toDisplayName` TEXT NOT NULL,
                `status` TEXT NOT NULL,
                `createdAtMs` INTEGER NOT NULL,
                PRIMARY KEY(`id`)
              )
              """.trimIndent()
            )
          }
        }

    val MIGRATION_5_6 =
      object : Migration(5, 6) {
        override fun migrate(db: SupportSQLiteDatabase) {
          db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS `local_profile_new` (
              `id` TEXT NOT NULL,
              `uid` TEXT NOT NULL,
              `displayName` TEXT NOT NULL,
              `displayNameLower` TEXT NOT NULL,
              `photoUrl` TEXT,
              `level` INTEGER NOT NULL,
              `xp` INTEGER NOT NULL,
              `xpToNextLevel` INTEGER NOT NULL,
              `coins` INTEGER NOT NULL,
              `gems` INTEGER NOT NULL,
              `bestScore` INTEGER NOT NULL,
              `totalDistance` INTEGER NOT NULL,
              `totalRuns` INTEGER NOT NULL,
              `totalCoinsCollected` INTEGER NOT NULL,
              `activeMultiplier` INTEGER NOT NULL,
              `multiplierExpiresAt` INTEGER NOT NULL,
              `equippedHeroId` TEXT NOT NULL,
              `equippedCompanionId` TEXT NOT NULL,
              `unlockedHeroIdsJson` TEXT NOT NULL,
              `unlockedCompanionIdsJson` TEXT NOT NULL,
              `upgradeMagnetLevel` INTEGER NOT NULL,
              `upgradePowerLevel` INTEGER NOT NULL,
              `upgradeShieldLevel` INTEGER NOT NULL,
              `upgradeScoreLevel` INTEGER NOT NULL,
              `collectionIdsJson` TEXT NOT NULL,
              `inventoryMagnets` INTEGER NOT NULL,
              `inventoryShields` INTEGER NOT NULL,
              `inventoryMultipliers` INTEGER NOT NULL,
              `inventoryHeadStarts` INTEGER NOT NULL,
              `nextFreeChestAt` INTEGER NOT NULL,
              `seasonLevel` INTEGER NOT NULL,
              `seasonXp` INTEGER NOT NULL,
              `claimedSeasonTiersJson` TEXT NOT NULL,
              `eventSakuraTokens` INTEGER NOT NULL,
              `claimedEventMilestonesJson` TEXT NOT NULL,
              `claimedAchievementIdsJson` TEXT NOT NULL,
              `dailyMissionCoins` INTEGER NOT NULL,
              `dailyMissionCoinsClaimed` INTEGER NOT NULL,
              `dailyMissionRuns` INTEGER NOT NULL,
              `dailyMissionRunsClaimed` INTEGER NOT NULL,
              `dailyNearMisses` INTEGER NOT NULL,
              `dailyNearMissesClaimed` INTEGER NOT NULL,
              `dailyShibaUses` INTEGER NOT NULL,
              `dailyShibaUsesClaimed` INTEGER NOT NULL,
              `dailyMissionResetKey` TEXT NOT NULL,
              `weeklyMissionDistance` INTEGER NOT NULL,
              `weeklyMissionDistanceClaimed` INTEGER NOT NULL,
              `weeklyMissionJumps` INTEGER NOT NULL,
              `weeklyMissionJumpsClaimed` INTEGER NOT NULL,
              `weeklyShibaUses` INTEGER NOT NULL,
              `weeklyShibaUsesClaimed` INTEGER NOT NULL,
              `weeklyTrainJumps` INTEGER NOT NULL,
              `weeklyTrainJumpsClaimed` INTEGER NOT NULL,
              `weeklyMissionResetKey` TEXT NOT NULL,
              `totalJumps` INTEGER NOT NULL,
              `totalSlides` INTEGER NOT NULL,
              `rushLettersMask` INTEGER NOT NULL,
              `rushResetKey` TEXT NOT NULL,
              `rushWordsCompleted` INTEGER NOT NULL,
              `loginStreakDay` INTEGER NOT NULL,
              `loginLastClaimKey` TEXT NOT NULL,
              `gachaDraws` INTEGER NOT NULL,
              `updatedAtMs` INTEGER NOT NULL,
              PRIMARY KEY(`id`)
            )
            """.trimIndent()
          )
          db.execSQL(
            """
            INSERT INTO `local_profile_new` (
              `id`, `uid`, `displayName`, `displayNameLower`, `photoUrl`,
              `level`, `xp`, `xpToNextLevel`, `coins`, `gems`,
              `bestScore`, `totalDistance`, `totalRuns`, `totalCoinsCollected`,
              `activeMultiplier`, `multiplierExpiresAt`,
              `equippedHeroId`, `equippedCompanionId`,
              `unlockedHeroIdsJson`, `unlockedCompanionIdsJson`,
              `upgradeMagnetLevel`, `upgradePowerLevel`, `upgradeShieldLevel`, `upgradeScoreLevel`,
              `collectionIdsJson`,
              `inventoryMagnets`, `inventoryShields`, `inventoryMultipliers`, `inventoryHeadStarts`,
              `nextFreeChestAt`, `seasonLevel`, `seasonXp`, `claimedSeasonTiersJson`,
              `eventSakuraTokens`, `claimedEventMilestonesJson`, `claimedAchievementIdsJson`,
              `dailyMissionCoins`, `dailyMissionCoinsClaimed`,
              `dailyMissionRuns`, `dailyMissionRunsClaimed`,
              `dailyNearMisses`, `dailyNearMissesClaimed`,
              `dailyShibaUses`, `dailyShibaUsesClaimed`, `dailyMissionResetKey`,
              `weeklyMissionDistance`, `weeklyMissionDistanceClaimed`,
              `weeklyMissionJumps`, `weeklyMissionJumpsClaimed`,
              `weeklyShibaUses`, `weeklyShibaUsesClaimed`,
              `weeklyTrainJumps`, `weeklyTrainJumpsClaimed`, `weeklyMissionResetKey`,
              `totalJumps`, `totalSlides`,
              `rushLettersMask`, `rushResetKey`, `rushWordsCompleted`,
              `loginStreakDay`, `loginLastClaimKey`, `gachaDraws`, `updatedAtMs`
            )
            SELECT
              `id`, `uid`, `displayName`, `displayNameLower`, `photoUrl`,
              `level`, `xp`, `xpToNextLevel`, `coins`, `gems`,
              `bestScore`, `totalDistance`, `totalRuns`, `totalCoinsCollected`,
              `activeMultiplier`, `multiplierExpiresAt`,
              `equippedHeroId`, `equippedCompanionId`,
              `unlockedHeroIdsJson`, `unlockedCompanionIdsJson`,
              `upgradeMagnetLevel`, `upgradeCarLevel`, `upgradeShieldLevel`, `upgradeScoreLevel`,
              `collectionIdsJson`,
              `inventoryMagnets`, `inventoryShields`, `inventoryMultipliers`, `inventoryHeadStarts`,
              `nextFreeChestAt`, `seasonLevel`, `seasonXp`, `claimedSeasonTiersJson`,
              `eventSakuraTokens`, `claimedEventMilestonesJson`, `claimedAchievementIdsJson`,
              `dailyMissionCoins`, `dailyMissionCoinsClaimed`,
              `dailyMissionRuns`, `dailyMissionRunsClaimed`,
              `dailyNearMisses`, `dailyNearMissesClaimed`,
              `dailyShibaUses`, `dailyShibaUsesClaimed`, `dailyMissionResetKey`,
              `weeklyMissionDistance`, `weeklyMissionDistanceClaimed`,
              `weeklyMissionJumps`, `weeklyMissionJumpsClaimed`,
              0, 0,
              `weeklyTrainJumps`, `weeklyTrainJumpsClaimed`, `weeklyMissionResetKey`,
              `totalJumps`, `totalSlides`,
              `rushLettersMask`, `rushResetKey`, `rushWordsCompleted`,
              `loginStreakDay`, `loginLastClaimKey`, `gachaDraws`, `updatedAtMs`
            FROM `local_profile`
            """.trimIndent()
          )
          db.execSQL("DROP TABLE `local_profile`")
          db.execSQL("ALTER TABLE `local_profile_new` RENAME TO `local_profile`")
        }
      }

    fun getInstance(context: Context): AnimeRushDatabase {
      return instance
        ?: synchronized(this) {
          instance
            ?: Room.databaseBuilder(
                context.applicationContext,
                AnimeRushDatabase::class.java,
                "anime_rush_local.db",
              )
              .addMigrations(
                MIGRATION_1_2,
                MIGRATION_2_3,
                MIGRATION_3_4,
                MIGRATION_4_5,
                MIGRATION_5_6,
              )
              .build()
              .also { instance = it }
        }
    }
  }
}
