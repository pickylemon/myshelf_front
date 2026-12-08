/** 화면에서 필요한 도서 정보. API DTO와 분리한 프로토타입 모델이다. */
export type DisplayBook = Readonly<{
  id: string;
  title: string;
  author: string;
  publisher: string;
  description: string;
  readingStatus: 'WANT_TO_READ' | 'READING' | 'READ';
}>;

/** 미리보기와 선택을 동시에 활성화하는 상태를 만들지 않는다. */
export type BookInteraction =
  | { kind: 'browsing'; previewId: string | null }
  | { kind: 'selected'; bookId: string };

export const readingStatusLabels: Record<DisplayBook['readingStatus'], string> = {
  WANT_TO_READ: '읽고 싶음',
  READING: '읽는 중',
  READ: '완독',
};
