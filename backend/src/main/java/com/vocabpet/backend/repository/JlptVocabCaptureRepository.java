package com.vocabpet.backend.repository;

import com.vocabpet.backend.entity.JlptVocabCapture;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JlptVocabCaptureRepository extends JpaRepository<JlptVocabCapture, Long> {

    Optional<JlptVocabCapture> findByUserIdAndVocabularyIdAndSourceExamIdAndSourceQuestionKey(
            Long userId, Long vocabularyId, String examId, String questionKey);

    List<JlptVocabCapture> findByUserIdAndSourceExamIdAndSourceQuestionKeyOrderByCreatedAtAsc(
            Long userId, String examId, String questionKey);

    List<JlptVocabCapture> findByUserIdOrderByCreatedAtDesc(Long userId);
}
