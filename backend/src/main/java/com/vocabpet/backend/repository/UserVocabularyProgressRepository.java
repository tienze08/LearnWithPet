package com.vocabpet.backend.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.vocabpet.backend.entity.UserVocabularyProgress;
import com.vocabpet.backend.entity.Vocabulary;
import com.vocabpet.backend.entity.enums.Status;

public interface UserVocabularyProgressRepository
                extends JpaRepository<UserVocabularyProgress, Long> {

        Optional<UserVocabularyProgress> findByUserIdAndVocabularyId(
                        Long userId,
                        Long vocabularyId);

        // Review Center: due rows from any source (flashcard or Tango)
        @Query("""
                        SELECT p
                        FROM UserVocabularyProgress p
                        WHERE p.user.id = :userId
                        AND (p.nextReviewTime IS NULL OR p.nextReviewTime <= :now)
                        ORDER BY p.nextReviewTime ASC
                        """)
        List<UserVocabularyProgress> findAllDueForUser(
                        @org.springframework.data.repository.query.Param("userId") Long userId,
                        @org.springframework.data.repository.query.Param("now") LocalDateTime now);

        List<UserVocabularyProgress> findByUserIdAndVocabularyIdIn(
                        Long userId,
                        java.util.Collection<Long> vocabularyIds);

        // Unified record: canonical Tango word shared by lessons and decks
        Optional<UserVocabularyProgress> findByUserIdAndTangoVocabularyId(
                        Long userId,
                        Long tangoVocabularyId);

        // Study Session
        @Query("""
                        SELECT p
                        FROM UserVocabularyProgress p
                        WHERE p.user.id=:userId
                        AND p.vocabulary.deck.user.id=:userId
                        AND p.vocabulary.deck.id=:deckId
                        AND (p.nextReviewTime IS NULL OR p.nextReviewTime<=:now)
                        ORDER BY p.nextReviewTime ASC
                        """)
        List<UserVocabularyProgress> findDueCards(
                        Long userId,
                        Long deckId,
                        LocalDateTime now);

        // Quiz Desktop
        @Query("""
                        SELECT p
                        FROM UserVocabularyProgress p
                        WHERE p.user.id=:userId
                        AND p.vocabulary.deck.user.id=:userId
                        AND (p.nextReviewTime IS NULL OR p.nextReviewTime<=:now)
                        ORDER BY p.nextReviewTime ASC
                        """)
        List<UserVocabularyProgress> findDueCardsForQuiz(
                        Long userId,
                        LocalDateTime now);

        @Query("""
                        SELECT p
                        FROM UserVocabularyProgress p
                        WHERE p.user.id = :userId
                        AND p.vocabulary.deck.user.id = :userId
                        AND p.vocabulary.deck.id = :deckId
                        AND (p.nextReviewTime IS NULL OR p.nextReviewTime <= :now)
                        ORDER BY p.nextReviewTime ASC
                        """)
        List<UserVocabularyProgress> findDueCardsForQuizAndDeck(
                        Long userId, Long deckId, LocalDateTime now);

        @Query("""
                        SELECT COUNT(p)
                        FROM UserVocabularyProgress p
                        WHERE p.user.id=:userId
                        AND p.vocabulary.deck.user.id=:userId
                        AND (p.nextReviewTime IS NULL OR p.nextReviewTime<=:now)
                        """)
        long countDueCards(Long userId, LocalDateTime now);

        @Query("""
                        SELECT p
                        FROM UserVocabularyProgress p
                        WHERE p.user.id = :userId
                        AND p.vocabulary.deck.user.id = :userId
                        AND p.nextReviewTime > :now
                        ORDER BY p.nextReviewTime ASC
                        """)
        List<UserVocabularyProgress> findUpcomingCards(Long userId, LocalDateTime now);

        @Query("""
                        SELECT COUNT(p)
                        FROM UserVocabularyProgress p
                        WHERE p.user.id = :userId
                        AND p.vocabulary.deck.user.id = :userId
                        """)
        long countOwnedByUserId(Long userId);

        @Query("""
                        SELECT v
                        FROM Vocabulary v
                        WHERE v.deck.id=:deckId
                        AND v.deck.user.id=:userId
                        AND v.id NOT IN (
                            SELECT p.vocabulary.id
                            FROM UserVocabularyProgress p
                            WHERE p.user.id=:userId
                        )
                        """)
        List<Vocabulary> findNewCards(
                        Long userId,
                        Long deckId);

        @Query("""
                        SELECT v
                        FROM Vocabulary v
                        WHERE v.deck.user.id=:userId
                        AND v.id NOT IN (
                            SELECT p.vocabulary.id
                            FROM UserVocabularyProgress p
                            WHERE p.user.id=:userId
                        )
                        ORDER BY v.id ASC
                        """)
        List<Vocabulary> findNewCardsForQuiz(Long userId);

        List<UserVocabularyProgress> findByUserIdAndTangoVocabularyIdIn(Long userId, java.util.Collection<Long> tangoVocabularyIds);

        long countByUserIdAndRepetitionsGreaterThanEqual(Long userId, int repetitions);

        long countByUserIdAndRepetitionsBetween(Long userId, int minimumRepetitions, int maximumRepetitions);

        long countByUserIdAndVocabularyDeckId(Long userId, Long deckId);

        long countByUserIdAndVocabularyDeckIdAndStatus(Long userId, Long deckId, Status status);
}
