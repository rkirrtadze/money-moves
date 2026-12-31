import { File } from 'expo-file-system';

// SMS-ის ფაილები: შენახვის მერე იშლება, და თუ ვერ წაიშალა, მეორედ არ იკითხება.
let mockFiles: File[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { document: '/' },
  Directory: class { exists = true; list = () => mockFiles; },
  File: class {
    name: string;
    stuck: boolean;
    constructor(...args: [string, boolean]) { [this.name, this.stuck] = args; }
    textSync = () => `text ${this.name}`;
    delete = () => { if (this.stuck) throw new Error('stuck'); mockFiles = mockFiles.filter((f) => f.name !== this.name); };
  },
}));
const { takeArrived } = jest.requireActual<typeof import('../../src/inbox')>('../../src/inbox');
const file = (name: string, stuck = false) => new (File as unknown as new (name: string, stuck: boolean) => File)(name, stuck);

test('წაუშლელი ფაილი მეორედ არ იწერება და ახალს არ აჩერებს', () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  let handled: string[] = [];
  const got: string[][] = [];
  const take = () => takeArrived((list, files) => { got.push(list.map((x) => x.text)); handled = files; }, handled);
  mockFiles = [file('2.txt'), file('1.txt', true)];
  take();
  take();
  mockFiles = [...mockFiles, file('3.txt')];
  take();
  take();
  expect(got).toEqual([['text 1.txt', 'text 2.txt'], ['text 3.txt']]);
  expect(mockFiles.map((f) => f.name)).toEqual(['1.txt']);
});

test('თუ შენახვა ჩავარდა, ფაილი რჩება', () => {
  mockFiles = [file('5.txt')];
  expect(() => takeArrived(() => { throw new Error('db'); }, [])).toThrow('db');
  expect(mockFiles).toHaveLength(1);
});
