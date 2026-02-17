interface User {
    id: number
    name: string
    email?: string
    isActive: boolean
}

function CreateUser(id: number, name: string, email?: string, isActive: boolean = true): User {
    return {
        id,
        name,
        email,
        isActive
    }
}

const user1 = CreateUser(1, 'Egor', 'egor@e');
const user2 = CreateUser(2, 'Lesha'); 

interface Book {
    title: string
    author: string
    year?: number
    genre: 'fiction' | 'non-fiction'
}

function createBook(book: Book): Book{
    return book
}

const book1 = createBook({
    title: '1984',
    author: 'George Orwell',
    year: 1949,
    genre: 'fiction',
  });
  
  const book2 = createBook({
    title: 'Sapiens',
    author: 'Yuval Noah Harari',
    genre: 'non-fiction',
  });


function calculateArea(shape: 'circle', radius: number): number;
function calculateArea(shape: 'square', side: number): number;

function calculateArea(shape: 'circle' | 'square', value: number): number {
  switch (shape) {
    case 'circle':
      return Math.PI * value * value;
    case 'square':
      return value * value;
    default:
      const exhaustiveCheck: never = shape;
      throw new Error(`Unsupported shape: ${shape}`);
  }
}

const circleArea = calculateArea('circle', 5);
const squareArea = calculateArea('square', 4);


type Status = 'active' | 'inactive' | 'new';

function getStatusColor(status: Status): string {
  switch (status) {
    case 'active':
      return 'green';
    case 'inactive':
      return 'gray';
    case 'new':
      return 'blue';
  }
}

const statusColor1 = getStatusColor('active');   
const statusColor2 = getStatusColor('inactive'); 
const statusColor3 = getStatusColor('new');      


type StringFormatter = (str: string, uppercase?: boolean) => string;

const capitalizeFirstLetter: StringFormatter = (str, uppercase = false) => {
    if (!str) return '';
    let result = str.charAt(0).toUpperCase() + str.slice(1);
    if (uppercase) {
      result = result.toUpperCase();
    }
    return result;
  };

  const formatted1 = capitalizeFirstLetter('hello');
  const formatted2 = capitalizeFirstLetter('hello', true);

  function getFirstElement<T>(arr: T[]): T | undefined {
    if (arr.length === 0) {
      return undefined;
    }
    return arr[0];
  }
  
  const numbers = [10, 20, 30];
  const firstNumber = getFirstElement(numbers);
  
  const strings = [];
  const firstString = getFirstElement(strings);


  interface HasId {
    id: number;
  }
  
  function findById<T extends HasId>(items: T[], id: number): T | undefined {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.id === id) {
        return item;
      }
    }
    return undefined;
  }
  
  interface UserWithId extends HasId {
    name: string;
  }
  
  const usersWithId: UserWithId[] = [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
  ];
  
  const foundUser = findById(usersWithId, 2);

  console.log('user1:', user1);
  console.log('user2:', user2);
  console.log('book1:', book1);
  console.log('book2:', book2);
  console.log(`Площадь круга с радиусом 5: ${circleArea.toFixed(2)}`);
  console.log(`Площадь квадрата со стороной 4: ${squareArea}`);
  console.log('statusColor1:', statusColor1);
  console.log('statusColor2:', statusColor2);
  console.log('statusColor3:', statusColor3);
  console.log('formatted1:', formatted1);
  console.log('formatted2:', formatted2);
  console.log('firstNumber:', firstNumber);
  console.log('firstString:', firstString);
  console.log('foundUser:', foundUser);













