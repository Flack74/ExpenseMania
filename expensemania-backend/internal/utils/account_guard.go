package utils

import (
	"hash/fnv"
	"sync"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

// A bounded array avoids accumulating account IDs in memory. Ordinary
// concurrent account requests share a read lock; account deletion waits for
// them and prevents new requests from writing while the transaction runs.
// This is an in-process guard (a future horizontally scaled deployment must
// coordinate account lifecycle across instances).
var accountGuards [256]sync.RWMutex

func LockAccount(id primitive.ObjectID, exclusive bool) func() {
	h := fnv.New32a()
	_, _ = h.Write(id[:])
	lock := &accountGuards[h.Sum32()%uint32(len(accountGuards))]
	if exclusive {
		lock.Lock()
		return lock.Unlock
	}
	lock.RLock()
	return lock.RUnlock
}
