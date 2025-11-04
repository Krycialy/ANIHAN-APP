import { FontAwesome5 } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { encryptText } from '../lib/encryptionUtils';
import { supabase } from '../lib/supabase';

interface MigrationResult {
  table: string;
  encrypted: number;
  skipped: number;
  failed: number;
  status: 'pending' | 'running' | 'completed' | 'error';
}

export default function MigrateDataScreen() {
  const [results, setResults] = useState<MigrationResult[]>([
    { table: 'Community Posts', encrypted: 0, skipped: 0, failed: 0, status: 'pending' },
    { table: 'Community Comments', encrypted: 0, skipped: 0, failed: 0, status: 'pending' },
    { table: 'Order Messages', encrypted: 0, skipped: 0, failed: 0, status: 'pending' },
    { table: 'Task Descriptions', encrypted: 0, skipped: 0, failed: 0, status: 'pending' },
    { table: 'Product Descriptions', encrypted: 0, skipped: 0, failed: 0, status: 'pending' },
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState('');

  // Alert modal states
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);

  // Alert helper functions
  const showAlert = (title: string, message: string, action?: () => void) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertAction(() => action || null);
    setShowAlertModal(true);
  };

  const hideAlert = () => {
    setShowAlertModal(false);
    setAlertAction(null);
  };

  const isEncrypted = (text: string): boolean => {
    return text.includes(':') && text.split(':').length === 2;
  };

  const updateResult = (index: number, updates: Partial<MigrationResult>) => {
    setResults(prev => {
      const newResults = [...prev];
      newResults[index] = { ...newResults[index], ...updates };
      return newResults;
    });
  };

  const migrateCommunityPosts = async () => {
    const index = 0;
    updateResult(index, { status: 'running' });
    setCurrentStep('Migrating Community Posts...');

    try {
      const { data: posts, error: fetchError } = await supabase
        .from('community_posts')
        .select('id, content')
        .not('content', 'is', null);

      if (fetchError) throw fetchError;
      if (!posts || posts.length === 0) {
        updateResult(index, { status: 'completed' });
        return;
      }

      let encrypted = 0, skipped = 0, failed = 0;

      for (const post of posts) {
        if (!post.content || isEncrypted(post.content)) {
          skipped++;
          continue;
        }

        try {
          const encryptedContent = await encryptText(post.content);
          const { error: updateError } = await supabase
            .from('community_posts')
            .update({ content: encryptedContent })
            .eq('id', post.id);

          if (updateError) failed++;
          else encrypted++;
        } catch {
          failed++;
        }
      }

      updateResult(index, { encrypted, skipped, failed, status: 'completed' });
    } catch (error) {
      updateResult(index, { status: 'error' });
      console.error('Community Posts error:', error);
    }
  };

  const migrateCommunityComments = async () => {
    const index = 1;
    updateResult(index, { status: 'running' });
    setCurrentStep('Migrating Community Comments...');

    try {
      const { data: comments, error: fetchError } = await supabase
        .from('post_comments')
        .select('id, content')
        .not('content', 'is', null);

      if (fetchError) throw fetchError;
      if (!comments || comments.length === 0) {
        updateResult(index, { status: 'completed' });
        return;
      }

      let encrypted = 0, skipped = 0, failed = 0;

      for (const comment of comments) {
        if (!comment.content || isEncrypted(comment.content)) {
          skipped++;
          continue;
        }

        try {
          const encryptedContent = await encryptText(comment.content);
          const { error: updateError } = await supabase
            .from('post_comments')
            .update({ content: encryptedContent })
            .eq('id', comment.id);

          if (updateError) failed++;
          else encrypted++;
        } catch {
          failed++;
        }
      }

      updateResult(index, { encrypted, skipped, failed, status: 'completed' });
    } catch (error) {
      updateResult(index, { status: 'error' });
      console.error('Community Comments error:', error);
    }
  };

  const migrateOrderMessages = async () => {
    const index = 2;
    updateResult(index, { status: 'running' });
    setCurrentStep('Migrating Order Messages...');

    try {
      const { data: orders, error: fetchError } = await supabase
        .from('orders')
        .select('id, message')
        .not('message', 'is', null);

      if (fetchError) throw fetchError;
      if (!orders || orders.length === 0) {
        updateResult(index, { status: 'completed' });
        return;
      }

      let encrypted = 0, skipped = 0, failed = 0;

      for (const order of orders) {
        if (!order.message || isEncrypted(order.message)) {
          skipped++;
          continue;
        }

        try {
          const encryptedMessage = await encryptText(order.message);
          const { error: updateError } = await supabase
            .from('orders')
            .update({ message: encryptedMessage })
            .eq('id', order.id);

          if (updateError) failed++;
          else encrypted++;
        } catch {
          failed++;
        }
      }

      updateResult(index, { encrypted, skipped, failed, status: 'completed' });
    } catch (error) {
      updateResult(index, { status: 'error' });
      console.error('Order Messages error:', error);
    }
  };

  const migrateTaskDescriptions = async () => {
    const index = 3;
    updateResult(index, { status: 'running' });
    setCurrentStep('Migrating Task Descriptions...');

    try {
      const { data: tasks, error: fetchError } = await supabase
        .from('add_task')
        .select('id, description')
        .not('description', 'is', null);

      if (fetchError) throw fetchError;
      if (!tasks || tasks.length === 0) {
        updateResult(index, { status: 'completed' });
        return;
      }

      let encrypted = 0, skipped = 0, failed = 0;

      for (const task of tasks) {
        if (!task.description || isEncrypted(task.description)) {
          skipped++;
          continue;
        }

        try {
          const encryptedDescription = await encryptText(task.description);
          const { error: updateError } = await supabase
            .from('add_task')
            .update({ description: encryptedDescription })
            .eq('id', task.id);

          if (updateError) failed++;
          else encrypted++;
        } catch {
          failed++;
        }
      }

      updateResult(index, { encrypted, skipped, failed, status: 'completed' });
    } catch (error) {
      updateResult(index, { status: 'error' });
      console.error('Task Descriptions error:', error);
    }
  };

  const migrateProductDescriptions = async () => {
    const index = 4;
    updateResult(index, { status: 'running' });
    setCurrentStep('Migrating Product Descriptions...');

    try {
      const { data: products, error: fetchError } = await supabase
        .from('my_products')
        .select('id, description')
        .not('description', 'is', null);

      if (fetchError) throw fetchError;
      if (!products || products.length === 0) {
        updateResult(index, { status: 'completed' });
        return;
      }

      let encrypted = 0, skipped = 0, failed = 0;

      for (const product of products) {
        if (!product.description || isEncrypted(product.description)) {
          skipped++;
          continue;
        }

        try {
          const encryptedDescription = await encryptText(product.description);
          const { error: updateError } = await supabase
            .from('my_products')
            .update({ description: encryptedDescription })
            .eq('id', product.id);

          if (updateError) failed++;
          else encrypted++;
        } catch {
          failed++;
        }
      }

      updateResult(index, { encrypted, skipped, failed, status: 'completed' });
    } catch (error) {
      updateResult(index, { status: 'error' });
      console.error('Product Descriptions error:', error);
    }
  };

  const runMigration = async () => {
    showAlert(
      'Confirm Migration',
      'This will encrypt all plain text data in the database. Already encrypted data will be skipped. Continue?',
      async () => {
        setIsRunning(true);
        
        await migrateCommunityPosts();
        await migrateCommunityComments();
        await migrateOrderMessages();
        await migrateTaskDescriptions();
        await migrateProductDescriptions();
        
        setCurrentStep('Migration completed!');
        setIsRunning(false);
        
        showAlert(
          'Migration Complete',
          'All data has been migrated. Check the results below.'
        );
      }
    );
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return 'clock';
      case 'running': return 'spinner';
      case 'completed': return 'check-circle';
      case 'error': return 'exclamation-circle';
      default: return 'question-circle';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#999';
      case 'running': return '#2196F3';
      case 'completed': return '#4CAF50';
      case 'error': return '#F44336';
      default: return '#999';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <FontAwesome5 name="arrow-left" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Data Migration</Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.infoCard}>
          <FontAwesome5 name="info-circle" size={24} color="#2196F3" />
          <Text style={styles.infoTitle}>About This Migration</Text>
          <Text style={styles.infoText}>
            This tool will encrypt all existing plain text data in your database:
          </Text>
          <Text style={styles.infoText}>• Community Posts & Comments</Text>
          <Text style={styles.infoText}>• Order Messages</Text>
          <Text style={styles.infoText}>• Task Descriptions</Text>
          <Text style={styles.infoText}>• Product Descriptions</Text>
          <Text style={styles.infoText}>{'\n'}Already encrypted data will be automatically skipped.</Text>
        </View>

        {currentStep !== '' && (
          <View style={styles.currentStepCard}>
            <Text style={styles.currentStepText}>{currentStep}</Text>
          </View>
        )}

        <View style={styles.resultsContainer}>
          {results.map((result, index) => (
            <View key={index} style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <FontAwesome5 
                  name={getStatusIcon(result.status)} 
                  size={20} 
                  color={getStatusColor(result.status)}
                />
                <Text style={styles.resultTable}>{result.table}</Text>
                {result.status === 'running' && (
                  <ActivityIndicator size="small" color="#2196F3" />
                )}
              </View>
              
              {result.status !== 'pending' && (
                <View style={styles.resultStats}>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Encrypted:</Text>
                    <Text style={[styles.statValue, { color: '#4CAF50' }]}>
                      {result.encrypted}
                    </Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Skipped:</Text>
                    <Text style={[styles.statValue, { color: '#FF9800' }]}>
                      {result.skipped}
                    </Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Failed:</Text>
                    <Text style={[styles.statValue, { color: '#F44336' }]}>
                      {result.failed}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          ))}
        </View>

        <TouchableOpacity 
          style={[styles.migrateButton, isRunning && styles.migrateButtonDisabled]}
          onPress={runMigration}
          disabled={isRunning}
        >
          {isRunning ? (
            <>
              <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.migrateButtonText}>Running Migration...</Text>
            </>
          ) : (
            <>
              <FontAwesome5 name="lock" size={16} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.migrateButtonText}>Start Migration</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ height: 50 }} />
      </ScrollView>

      {/* Custom Alert Modal */}
      <Modal
        visible={showAlertModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!alertAction) {
            hideAlert();
          }
        }}
      >
        <TouchableOpacity 
          style={styles.alertOverlay}
          activeOpacity={1}
          onPress={hideAlert}
        >
          <TouchableOpacity 
            style={styles.alertBox}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.alertTitle}>{alertTitle}</Text>
            <Text style={styles.alertMessage}>{alertMessage}</Text>
            
            {alertAction ? (
              <View style={styles.alertButtonContainer}>
                <TouchableOpacity 
                  onPress={hideAlert} 
                  style={[styles.alertButton, styles.cancelButton]}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => {
                    hideAlert();
                    if (alertAction) {
                      alertAction();
                    }
                  }} 
                  style={[styles.alertButton, styles.confirmButton]}
                >
                  <Text style={styles.confirmButtonText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={hideAlert} style={styles.singleAlertButton}>
                <Text style={styles.confirmButtonText}>OK</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingTop: 40,
    paddingBottom: 15,
    paddingHorizontal: 15,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  infoCard: {
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
    marginTop: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#1565C0',
    marginBottom: 4,
  },
  currentStepCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2196F3',
  },
  currentStepText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2196F3',
  },
  resultsContainer: {
    marginBottom: 16,
  },
  resultCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultTable: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 12,
    flex: 1,
  },
  resultStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  migrateButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  migrateButtonDisabled: {
    backgroundColor: '#999',
  },
  migrateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertBox: {
    width: '80%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 5,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  alertMessage: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  alertButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 10,
  },
  alertButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    minWidth: 80,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
  },
  confirmButton: {
    backgroundColor: '#4CAF50',
  },
  cancelButtonText: {
    color: '#666',
    fontWeight: 'bold',
    fontSize: 14,
  },
  confirmButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  singleAlertButton: {
    marginTop: 20,
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
  },
});



