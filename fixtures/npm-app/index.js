const { add } = require('fixture-math')
const result = add(2, 3)
if (result !== 5) throw new Error('Expected 5')
console.log(result)
