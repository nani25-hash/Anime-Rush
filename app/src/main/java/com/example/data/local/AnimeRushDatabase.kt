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
  version = 5,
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

    fun getInstance(context: Context): AnimeRushDatabase {
      return instance
        ?: synchronized(this) {
          instance
            ?: Room.databaseBuilder(
                context.applicationContext,
                AnimeRushDatabase::class.java,
                "anime_rush_local.db",
              )
              .addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4, MIGRATION_4_5)
              .build()
              .also { instance = it }
        }
    }
  }
}
