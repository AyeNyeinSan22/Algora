export const PLAYGROUND_STARTERS: Record<string, string> = {
  arrays: '# Create a list of values\nvalues = [4, 1, 3]\n# Add one value to the end\nvalues.append(2)\n# Sort and display the list\nvalues.sort()\nprint(values)',
  'linked-lists': '# Create a linked list\nitems = LinkedList()\n# Add nodes in order\nitems.append("Ada")\nitems.append("Lin")\n# Inspect the node values\nprint(items.to_list())',
  stack: '# Create an empty stack\nstack = []\n# Push values onto the top\nstack.append("book A")\nstack.append("book B")\n# Pop and inspect the top item\nprint(stack.pop())\nprint(stack)',
  queue: '# Create a first-in, first-out queue\nfrom collections import deque\nline = deque(["Ada"])\n# Add the next person\nline.append("Lin")\n# Serve the person at the front\nprint(line.popleft())',
  trees: '# Create a binary search tree\ntree = BST()\n# Insert values into the tree\nfor value in [8, 3, 10, 1]:\n    tree.insert(value)\n# Read the sorted traversal\nprint(tree.inorder())',
  'searching-sorting': '# Start with an unsorted list\nvalues = [8, 2, 5, 1]\n# Sort the values\nvalues.sort()\n# Search for a value\ntarget = 5\nprint(target in values)\nprint(values)',
};
