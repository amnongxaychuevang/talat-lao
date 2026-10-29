import { EventSubscriber, EntitySubscriberInterface, InsertEvent, UpdateEvent, RemoveEvent } from "typeorm";
import { AuditLog } from "./AuditLog";
import { AppDataSource } from "../data-source";

@EventSubscriber()
export class AuditSubscriber implements EntitySubscriberInterface {
  
  // We don't restrict this to a specific entity, it listens to all
  // But we filter out AuditLog and ActivityLog to prevent infinite loops

  private async createLog(action: string, event: InsertEvent<any> | UpdateEvent<any> | RemoveEvent<any>, oldVal: any, newVal: any) {
    if (!event.metadata || event.metadata.tableName === "audit_log" || event.metadata.tableName === "activity_log") {
      return;
    }

    const log = new AuditLog();
    log.action = action;
    log.table_name = event.metadata.tableName;
    
    // Bypass TS error for event union types by checking entityId or entity.id
    const entityId = (event as any).entityId || event.entity?.id || "unknown";
    log.record_id = String(entityId);
    
    log.old_value = oldVal;
    log.new_value = newVal;
    
    // In a real app with Request context (like ClsHooked or AsyncLocalStorage), 
    // you would fetch the current user ID here.
    // log.user_id = getCurrentUserId();

    const repo = event.connection.getRepository(AuditLog);
    await repo.save(log);
  }

  async afterInsert(event: InsertEvent<any>) {
    await this.createLog("INSERT", event, null, event.entity);
  }

  async afterUpdate(event: UpdateEvent<any>) {
    await this.createLog("UPDATE", event, event.databaseEntity, event.entity);
  }

  async afterRemove(event: RemoveEvent<any>) {
    await this.createLog("DELETE", event, event.databaseEntity, null);
  }
}
