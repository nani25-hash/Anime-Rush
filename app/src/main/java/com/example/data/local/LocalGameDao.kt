package com.example.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface LocalGameDao {
  @Query("SELECT * FROM local_profile WHERE id = :id LIMIT 1")
  fun observeProfile(id: String = LOCAL_PLAYER_ID): Flow<LocalProfileEntity?>

  @Query("SELECT * FROM local_profile WHERE id = :id LIMIT 1")
  suspend fun getProfile(id: String = LOCAL_PLAYER_ID): LocalProfileEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun upsertProfile(entity: LocalProfileEntity)

  @Query("SELECT * FROM local_inbox ORDER BY createdAtMs DESC")
  suspend fun listInbox(): List<LocalInboxEntity>

  @Query("SELECT * FROM local_inbox WHERE id = :id LIMIT 1")
  suspend fun getInboxMessage(id: String): LocalInboxEntity?

  @Insert(onConflict = OnConflictStrategy.IGNORE)
  suspend fun insertInboxMessages(messages: List<LocalInboxEntity>)

  @Query("UPDATE local_inbox SET read = 1, claimed = 1 WHERE id = :id AND claimed = 0")
  suspend fun markInboxClaimed(id: String): Int

  @Query("SELECT * FROM local_friends ORDER BY displayName COLLATE NOCASE")
  suspend fun listFriends(): List<LocalFriendEntity>

  @Query("SELECT * FROM local_friends WHERE id = :id LIMIT 1")
  suspend fun getFriend(id: String): LocalFriendEntity?

  @Insert(onConflict = OnConflictStrategy.REPLACE)
  suspend fun upsertFriend(friend: LocalFriendEntity)

  @Query("DELETE FROM local_friends WHERE id = :id")
  suspend fun deleteFriend(id: String): Int

  @Query("SELECT * FROM local_friend_requests WHERE status = 'pending' ORDER BY createdAtMs DESC")
  suspend fun listFriendRequests(): List<LocalFriendRequestEntity>

  @Query("SELECT * FROM local_friend_requests WHERE id = :id LIMIT 1")
  suspend fun getFriendRequest(id: String): LocalFriendRequestEntity?

  @Insert(onConflict = OnConflictStrategy.ABORT)
  suspend fun insertFriendRequest(request: LocalFriendRequestEntity)

  @Query("UPDATE local_friend_requests SET status = :status WHERE id = :id AND status = 'pending'")
  suspend fun updateFriendRequestStatus(id: String, status: String): Int
}
