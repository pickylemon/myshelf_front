import type { DisplayBook } from './book';

const titles = [
  '느린 오후의 기록', '산책의 문장들', '우리가 머문 계절', '작은 정원의 시간',
  '밤을 건너는 편지', '먼 도시의 창문', '다정한 사물들', '숲으로 가는 길',
  '여름을 접어 두고', '아무도 모르는 서재', '빛이 앉은 자리', '오늘의 작은 발견',
  '커피가 식기 전에', '별을 읽는 마음', '비가 그친 골목', '종이 위의 여행',
  '마음의 지도', '조용한 파도의 이름', '내일의 산책', '오래된 집의 이야기',
  '나무 아래에서', '사소한 행복의 모양', '한낮의 달', '취향을 모으는 생활',
];
const authors = ['한서윤', '이도하', '정유림', '서지우', '김여운', '윤하늘'];
const statuses: DisplayBook['readingStatus'][] = ['WANT_TO_READ', 'READING', 'READ'];

/** 실제 출판 도서가 아닌 체험용 데이터. 외부 API·이미지를 요청하지 않는다. */
export function createDemoBooks(count: number): readonly DisplayBook[] {
  return Array.from({ length: count }, (_, index) => {
    const title = titles[index % titles.length] ?? '작은 이야기';
    const volume = Math.floor(index / titles.length);
    return {
      id: `demo-${index + 1}`,
      title: volume ? `${title} · ${volume + 1}` : title,
      author: authors[index % authors.length] ?? '한서윤',
      publisher: '작은숲 출판',
      description: '일상의 작은 순간과 오래 간직하고 싶은 마음을 담은 이야기입니다. 책장 탐색을 위해 만든 가상의 도서입니다.',
      readingStatus: statuses[index % statuses.length] ?? 'WANT_TO_READ',
    };
  });
}
