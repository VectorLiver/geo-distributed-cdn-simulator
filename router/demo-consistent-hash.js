const ConsistentHash = require('./consistent-hash');

// Demo: Show key redistribution when nodes are added/removed
console.log('=== Consistent Hashing Demo ===\n');

// Create hash ring with 3 nodes
const hash = new ConsistentHash(100);
hash.addNode('delhi');
hash.addNode('mumbai');
hash.addNode('bangalore');

console.log('Initial setup: 3 nodes (delhi, mumbai, bangalore)');
console.log('Virtual nodes per physical node: 100\n');

// Generate test keys (simulating content IDs)
const testKeys = [];
for (let i = 1; i <= 1000; i++) {
  testKeys.push(`content-${i}`);
}

// Get initial distribution
const initialDistribution = hash.getDistribution(testKeys);
console.log('Initial key distribution:');
Object.entries(initialDistribution).forEach(([node, count]) => {
  const percentage = ((count / testKeys.length) * 100).toFixed(2);
  console.log(`  ${node}: ${count} keys (${percentage}%)`);
});
console.log('');

// Add a 4th node
console.log('Adding 4th node: chennai');
hash.addNode('chennai');

const afterAddDistribution = hash.getDistribution(testKeys);
console.log('Distribution after adding chennai:');
Object.entries(afterAddDistribution).forEach(([node, count]) => {
  const percentage = ((count / testKeys.length) * 100).toFixed(2);
  console.log(`  ${node}: ${count} keys (${percentage}%)`);
});
console.log('');

// Calculate how many keys moved
console.log('Key movement analysis:');
let totalMoved = 0;
Object.entries(initialDistribution).forEach(([node, initialCount]) => {
  const afterCount = afterAddDistribution[node] || 0;
  const moved = initialCount - afterCount;
  if (moved > 0) {
    const percentage = ((moved / testKeys.length) * 100).toFixed(2);
    console.log(`  ${node}: ${moved} keys moved (${percentage}% of total)`);
    totalMoved += moved;
  }
});
console.log(`  Total keys moved: ${totalMoved} (${((totalMoved / testKeys.length) * 100).toFixed(2)}% of total)`);
console.log('');

// Remove a node
console.log('Removing node: mumbai');
hash.removeNode('mumbai');

const afterRemoveDistribution = hash.getDistribution(testKeys);
console.log('Distribution after removing mumbai:');
Object.entries(afterRemoveDistribution).forEach(([node, count]) => {
  const percentage = ((count / testKeys.length) * 100).toFixed(2);
  console.log(`  ${node}: ${count} keys (${percentage}%)`);
});
console.log('');

// Calculate how many keys moved after removal
console.log('Key movement analysis after removal:');
totalMoved = 0;
Object.entries(afterAddDistribution).forEach(([node, addCount]) => {
  const afterCount = afterRemoveDistribution[node] || 0;
  const moved = addCount - afterCount;
  if (moved > 0) {
    const percentage = ((moved / testKeys.length) * 100).toFixed(2);
    console.log(`  ${node}: ${moved} keys moved (${percentage}% of total)`);
    totalMoved += moved;
  }
});
console.log(`  Total keys moved: ${totalMoved} (${((totalMoved / testKeys.length) * 100).toFixed(2)}% of total)`);
console.log('');

// Compare with naive modulo hashing
console.log('=== Comparison with Naive Modulo Hashing ===');
console.log('With modulo hashing, adding/removing a node would redistribute ALL keys.');
console.log('With consistent hashing, only ~1/N keys are redistributed.');
console.log('For 4 nodes: consistent hashing moves ~25% of keys vs 100% with modulo.');
console.log('This makes consistent hashing ideal for dynamic distributed systems.');
