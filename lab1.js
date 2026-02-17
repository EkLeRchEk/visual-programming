function CreateUser(id, name, email, isActive) {
    if (isActive === void 0) { isActive = true; }
    return {
        id: id,
        name: name,
        email: email,
        isActive: isActive
    };
}
var user1 = CreateUser(1, 'Egor', 'egor@e');
var user2 = CreateUser(2, 'Lesha');
function createBook(book) {
    return book;
}
var book1 = createBook({
    title: '1984',
    author: 'George Orwell',
    year: 1949,
    genre: 'fiction'
});
var book2 = createBook({
    title: 'Sapiens',
    author: 'Yuval Noah Harari',
    genre: 'non-fiction'
});
function calculateArea(shape, value) {
    switch (shape) {
        case 'circle':
            return Math.PI * value * value;
        case 'square':
            return value * value;
        default:
            var exhaustiveCheck = shape;
            throw new Error("Unsupported shape: ".concat(shape));
    }
}
var circleArea = calculateArea('circle', 5);
var squareArea = calculateArea('square', 4);
function getStatusColor(status) {
    switch (status) {
        case 'active':
            return 'green';
        case 'inactive':
            return 'gray';
        case 'new':
            return 'blue';
    }
}
var statusColor1 = getStatusColor('active');
var statusColor2 = getStatusColor('inactive');
var statusColor3 = getStatusColor('new');
var capitalizeFirstLetter = function (str, uppercase) {
    if (uppercase === void 0) { uppercase = false; }
    if (!str)
        return '';
    var result = str.charAt(0).toUpperCase() + str.slice(1);
    if (uppercase) {
        result = result.toUpperCase();
    }
    return result;
};
var formatted1 = capitalizeFirstLetter('hello');
var formatted2 = capitalizeFirstLetter('hello', true);
function getFirstElement(arr) {
    if (arr.length === 0) {
        return undefined;
    }
    return arr[0];
}
var numbers = [10, 20, 30];
var firstNumber = getFirstElement(numbers);
var strings = [];
var firstString = getFirstElement(strings);
function findById(items, id) {
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.id === id) {
            return item;
        }
    }
    return undefined;
}
var usersWithId = [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
];
var foundUser = findById(usersWithId, 2);
console.log('user1:', user1);
console.log('user2:', user2);
console.log('book1:', book1);
console.log('book2:', book2);
console.log("\u041F\u043B\u043E\u0449\u0430\u0434\u044C \u043A\u0440\u0443\u0433\u0430 \u0441 \u0440\u0430\u0434\u0438\u0443\u0441\u043E\u043C 5: ".concat(circleArea.toFixed(2)));
console.log("\u041F\u043B\u043E\u0449\u0430\u0434\u044C \u043A\u0432\u0430\u0434\u0440\u0430\u0442\u0430 \u0441\u043E \u0441\u0442\u043E\u0440\u043E\u043D\u043E\u0439 4: ".concat(squareArea));
console.log('statusColor1:', statusColor1);
console.log('statusColor2:', statusColor2);
console.log('statusColor3:', statusColor3);
console.log('formatted1:', formatted1);
console.log('formatted2:', formatted2);
console.log('firstNumber:', firstNumber);
console.log('firstString:', firstString);
console.log('foundUser:', foundUser);
