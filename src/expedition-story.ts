type StoryBeat = {
  title: string
  line: string
  speaker: 'creator' | 'first' | 'farmer' | 'scout'
}

export const arrivalStory: StoryBeat = {
  title: '별에 남은 첫 발자국',
  line: '이름은 내가 지어 주었지만, 어디에 발을 디딜지는 저 아이들이 정할 것이다.',
  speaker: 'creator',
}

export const chapterStory = [
  {
    title: '첫째 날 · 제단의 불씨',
    line: '저 돌에도 불을 붙이면, 어두워지고 나서도 집으로 오는 길을 찾을 수 있겠죠?',
    speaker: 'first',
  },
  {
    title: '둘째 날 · 돌 아래의 울림',
    line: '어제는 내 발소리만 들렸는데, 오늘은 바위 너머에서도 누군가 두드려요.',
    speaker: 'scout',
  },
  {
    title: '셋째 날 · 낯선 모닥불',
    line: '저 불 곁에 빈 자리가 있어요. 누가 우리를 기다리고 있는 걸까요?',
    speaker: 'first',
  },
  {
    title: '넷째 날 · 재에 남은 발자국',
    line: '재 위에 발자국이 나란히 남았어요. 돌아갈 때도 이 길로 와요.',
    speaker: 'first',
  },
  {
    title: '다섯째 날 · 먼 별의 대답',
    line: '저쪽에서도 우리 빛이 보인다면, 이번에는 두 번 깜빡여 봐요.',
    speaker: 'scout',
  },
  {
    title: '여섯째 날 · 닫힌 왕좌',
    line: '오늘 우리 이름을 부르면 꼭 대답해요. 문 너머에서라도.',
    speaker: 'first',
  },
] satisfies readonly StoryBeat[]

export const bossStory: StoryBeat = {
  title: '마지막 사슬',
  line: '왕좌가 울릴 때마다 사슬이 당겨졌다. 나는 곁에 있는 생명들의 이름을 불렀다.',
  speaker: 'creator',
}
