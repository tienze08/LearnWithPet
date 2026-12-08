package com.vocabpet.backend.repository;

import com.vocabpet.backend.entity.JlptGrammarNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JlptGrammarNoteRepository extends JpaRepository<JlptGrammarNote, Long> {

    Optional<JlptGrammarNote> findByIdAndUserId(Long id, Long userId);

    List<JlptGrammarNote> findByUserIdAndSourceExamIdAndSourceQuestionKeyOrderByCreatedAtAsc(
            Long userId, String examId, String questionKey);

    List<JlptGrammarNote> findByUserIdOrderByCreatedAtDesc(Long userId);
}
